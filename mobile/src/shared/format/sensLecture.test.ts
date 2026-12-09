import { ancrerSensLecture, isolerFragment } from './sensLecture';

describe('ancrerSensLecture', () => {
  it('ancre une phrase arabe qui commence par un prénom latin', () => {
    expect(ancrerSensLecture('Leila يعرض 170 د.ت.')).toBe('\u200FLeila يعرض 170 د.ت.');
  });

  it('ne touche ni au français ni à l arabe pur', () => {
    expect(ancrerSensLecture('Leila propose 170 TND.')).toBe('Leila propose 170 TND.');
    expect(ancrerSensLecture('الناقل يعرض 170 د.ت.')).toBe('الناقل يعرض 170 د.ت.');
  });

  it('traite chaque ligne séparément', () => {
    expect(ancrerSensLecture('المهمة انتهات\nYoussef ألغى')).toBe(
      'المهمة انتهات\n\u200FYoussef ألغى',
    );
  });
});

describe('isolerFragment', () => {
  it('entoure le fragment d un isolat de direction', () => {
    expect(isolerFragment('Utilitaire 3,5 t')).toBe('⁨Utilitaire 3,5 t⁩');
  });
});
