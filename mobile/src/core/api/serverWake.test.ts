import axios, { AxiosError } from 'axios';
import {
  PING_URL,
  WAKE_MAX_RETRIES,
  WAKE_NOTICE_DELAY_MS,
  WAKE_PING_TIMEOUT_MS,
  getWakeState,
  isTransportFailure,
  markServerAwake,
  noteRequestTimeout,
  queryRetry,
  queryRetryDelay,
  resetServerWakeForTests,
  retryWakeIfUnreachable,
  subscribeWake,
  wakeServer,
} from './serverWake';

// Le serveur de production s'endort et met jusqu'à une minute à répondre au
// premier appel. Ces tests fixent l'état « réveil en cours / réveillé /
// injoignable » et, surtout, ce qu'il autorise : reprendre les LECTURES.

/** Un `/ping/` dont le test décide lui-même de l'issue. */
function pingEnAttente() {
  let repondre: () => void = () => undefined;
  let echouer: () => void = () => undefined;
  const promesse = new Promise((resolve, reject) => {
    repondre = () => resolve({ status: 200, data: 'pong' });
    echouer = () => reject(new AxiosError('timeout', 'ECONNABORTED'));
  });
  const espion = jest.spyOn(axios, 'get').mockReturnValue(promesse);
  return { repondre, echouer, espion };
}

const sansReponse = new AxiosError('Network Error', 'ERR_NETWORK');

beforeEach(() => {
  jest.useFakeTimers();
  resetServerWakeForTests();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('état du réveil', () => {
  it('ne prétend rien tant que le réveil n a pas été lancé', () => {
    expect(getWakeState()).toEqual({ status: 'idle', slow: false });
  });

  it('appelle /ping/ à la RACINE du serveur, avec 60 s de délai', () => {
    const { espion } = pingEnAttente();
    void wakeServer();

    expect(PING_URL).toBe('http://localhost:8000/ping/');
    expect(espion).toHaveBeenCalledWith(PING_URL, { timeout: WAKE_PING_TIMEOUT_MS });
    expect(WAKE_PING_TIMEOUT_MS).toBe(60_000);
  });

  it('réveil en cours, puis réveillé quand /ping/ répond', async () => {
    const { repondre } = pingEnAttente();
    const reveil = wakeServer();
    expect(getWakeState().status).toBe('waking');

    repondre();
    await expect(reveil).resolves.toBe('awake');
    expect(getWakeState()).toEqual({ status: 'awake', slow: false });
  });

  it('injoignable quand /ping/ échoue : ce n est plus un réveil', async () => {
    const { echouer } = pingEnAttente();
    const reveil = wakeServer();

    echouer();
    await expect(reveil).resolves.toBe('unreachable');
  });

  it('n annonce le réveil qu après cinq secondes sans réponse', () => {
    pingEnAttente();
    void wakeServer();

    jest.advanceTimersByTime(WAKE_NOTICE_DELAY_MS - 1);
    expect(getWakeState().slow).toBe(false);
    jest.advanceTimersByTime(1);
    expect(getWakeState()).toEqual({ status: 'waking', slow: true });
  });

  it('un seul /ping/ à la fois', () => {
    const { espion } = pingEnAttente();
    void wakeServer();
    void wakeServer();
    expect(espion).toHaveBeenCalledTimes(1);
  });

  it('une réponse de l API tranche avant le ping, qui ne revient pas dessus', async () => {
    const { echouer } = pingEnAttente();
    const reveil = wakeServer();

    markServerAwake();
    expect(getWakeState().status).toBe('awake');

    echouer(); // le ping tardif échoue : le verdict « réveillé » tient
    await reveil;
    expect(getWakeState().status).toBe('awake');
  });

  it('prévient ses abonnés à chaque changement', async () => {
    const { repondre } = pingEnAttente();
    const abonne = jest.fn();
    subscribeWake(abonne);

    const reveil = wakeServer();
    repondre();
    await reveil;
    expect(abonne).toHaveBeenCalledTimes(2); // waking, puis awake
  });

  it('serveur rendormi : un délai dépassé relance le réveil', async () => {
    const premier = pingEnAttente();
    const reveil = wakeServer();
    premier.repondre();
    await reveil;

    const second = pingEnAttente();
    noteRequestTimeout();
    expect(getWakeState().status).toBe('waking');
    // Le même espion compte les deux réveils : le second ping est bien parti.
    expect(second.espion).toHaveBeenCalledTimes(2);
  });

  it('un délai dépassé ne lance rien si le réveil n a jamais été lancé', () => {
    const { espion } = pingEnAttente();
    noteRequestTimeout();
    expect(espion).not.toHaveBeenCalled();
    expect(getWakeState().status).toBe('idle');
  });

  it('retour du réseau après « injoignable » : on réessaie', async () => {
    const premier = pingEnAttente();
    const reveil = wakeServer();
    premier.echouer();
    await reveil;

    pingEnAttente();
    retryWakeIfUnreachable();
    expect(getWakeState().status).toBe('waking');
  });
});

describe('isTransportFailure', () => {
  it('reconnaît une requête restée sans réponse', () => {
    expect(isTransportFailure(sansReponse)).toBe(true);
    expect(isTransportFailure({ kind: 'network' })).toBe(true); // erreur métier d une mutation
  });

  it('écarte un refus du serveur', () => {
    const refus = new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 403,
      statusText: 'Forbidden',
      data: {},
      headers: {},
      config: { headers: new axios.AxiosHeaders() },
    });
    expect(isTransportFailure(refus)).toBe(false);
    expect(isTransportFailure({ kind: 'state' })).toBe(false);
    expect(isTransportFailure(undefined)).toBe(false);
  });
});

describe('reprise des lectures', () => {
  it('hors réveil : une seule reprise, comme avant', () => {
    expect(queryRetry(0, sansReponse)).toBe(true);
    expect(queryRetry(1, sansReponse)).toBe(false);
  });

  it('pendant le réveil : insiste sur les échecs sans réponse, délai progressif', () => {
    pingEnAttente();
    void wakeServer();

    expect(queryRetry(1, sansReponse)).toBe(true);
    expect(queryRetry(WAKE_MAX_RETRIES - 1, sansReponse)).toBe(true);
    expect(queryRetry(WAKE_MAX_RETRIES, sansReponse)).toBe(false);
    expect([0, 1, 2, 3, 4].map(queryRetryDelay)).toEqual([2000, 4000, 8000, 10000, 10000]);
  });

  it('pendant le réveil : n insiste PAS sur un refus du serveur', () => {
    pingEnAttente();
    void wakeServer();
    expect(queryRetry(1, { kind: 'state' })).toBe(false);
  });

  it('une fois le serveur déclaré injoignable, on cesse d insister', async () => {
    const { echouer } = pingEnAttente();
    const reveil = wakeServer();
    echouer();
    await reveil;
    expect(queryRetry(1, sansReponse)).toBe(false);
  });
});
