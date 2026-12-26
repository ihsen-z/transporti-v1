import { appStorage } from '@/core/storage/appStorage';

// Dernier jeton de push enregistré auprès du serveur pour CE téléphone.
//
// La déconnexion en a besoin pour demander au serveur de ne plus rien envoyer
// ici ; or elle peut survenir avant que le hook de push ait relu le jeton
// (démarrage à froid, puis 401). D'où MMKV plutôt qu'une variable en mémoire.
//
// Un jeton Expo n'est pas un secret : il ne permet d'envoyer une notification
// qu'avec les identifiants du projet. Il peut donc vivre hors du Keystore.
const CLE = 'transporti.pushToken';

export const pushTokenStore = {
  get(): string | null {
    return appStorage.getString(CLE);
  },
  set(token: string): void {
    appStorage.setString(CLE, token);
  },
  clear(): void {
    appStorage.remove(CLE);
  },
};
