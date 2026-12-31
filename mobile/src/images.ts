import type { ImageSourcePropType } from 'react-native';
import type { PanoramaId } from './courtPanorama';

// Панорамы из утверждённого макета. Снимки из админки имеют приоритет.
export const halls: Record<PanoramaId, ImageSourcePropType> = {
  c1: require('../assets/img/hall-c1.jpg'),
  c2: require('../assets/img/hall-c2.jpg'),
  c3: require('../assets/img/hall-c3.jpg'),
  c4: require('../assets/img/hall-c4.jpg'),
  c5: require('../assets/img/hall-c5.jpg'),
  c6: require('../assets/img/hall-c6.jpg'),
};

const F1 = require('../assets/img/club-f1.webp');
const F2 = require('../assets/img/club-f2.webp');
const F5 = require('../assets/img/club-f5.webp');
const F6 = require('../assets/img/club-f6.webp');
/** Мини-футбольное поле — 777.png от заказчика (мяч и бутсы Padel Magas), обрезано в 4:3. */
const PITCH = require('../assets/img/club-777.webp');

export const IMG: Record<string, any> = {
  ...halls,
  f1: PITCH,
};
// Второй ракурс в галерее соответствует цвету выбранного покрытия.
export const COURT_PHOTOS: Record<PanoramaId, ImageSourcePropType[]> = {
  c1: [halls.c1, halls.c3, halls.c6],
  c2: [halls.c2, halls.c4],
  c3: [halls.c3, halls.c6, halls.c1],
  c4: [halls.c4, halls.c2],
  c5: [halls.c5, halls.c1, halls.c6],
  c6: [halls.c6, halls.c3, halls.c1],
};

// Обложки турниров. Менеджер выбирает их в админке — здесь это ключ в данных.
export const TOURN_IMG: Record<string, any> = {
  t1: F6, t2: F2, t3: F1, t4: F5,
};

// Логотип клуба. Из него же собраны иконки приложения — scripts/brand/make-icons.py.
export const LOGO = require('../assets/img/logo.png');
export const LOGO_RATIO = 844 / 1182;   // щит вытянутый: ширина / высота
