import { Frame, HALF, dot, hash, rand, spark, channels } from "./paint.js";
import { loadImage } from "./scene.picture.js";

/**
 * Объёмные рамки аватара: рисунок и карта весов, которую читает шейдер. Каналы карты: R — глубина, G — насколько
 * качается, B — свечение. Детали двигают «кости».
 */

/** Рисунки 1024 × 1024 */
const FILES = '/images/profile/frames/';
const SIZE = 1024;

/**
 * file — рисунок, shape — форма аватара (без неё — ромбик), wave — качание, depth — поворот за указателем,
 * shine — блики, light — свечение, glow и back — цвета, dust и color — что летает вокруг,
 * relief — сила теней на рисунке (без неё 1), from — откуда идут пар и ноты [x, y] или где течёт вода [x, верх, низ],
 * eyes — глаза [x, y, радиусы, чьи]: с одним номером моргают вместе, до 8,
 * lid — цвет века: оно опускается поверх глаза; без него глаз сжимается в линию,
 * top — ещё один слой поверх,
 * bones — [центр x, y, радиусы x, y, опора x, y, наклон в градусах, растяжение, скорость, фаза, от какой глубины];
 * глубина −9 — колесо: крутится целиком
 */
const VOLUMES = {
    vdragon: {
        file: 'dragon', wave: 5, depth: 1, shine: 1, light: 0.75,
        glow: '#7DF3E0', back: '#2393F1', dust: 'spark', color: '#9FD6FF',
        bones: [
            [745, 225, 200, 185, 890, 330, 2.4, 0.012, 1.1, 0, 0.5],
            [140, 700, 110, 130, 230, 800, 7, 0, 1.6, 1],
            [120, 440, 130, 330, 200, 440, 0, 0.02, 1.1, 2],
            [880, 520, 130, 250, 840, 520, 0, 0.02, 1.1, 2.6]
        ]
    },
    vfox: {
        file: 'fox', wave: 6, depth: 0.9, shine: 1, light: 0.75,
        glow: '#FFB347', back: '#5CC8FF', dust: 'wisp', color: '#6FD6FF',
        bones: [
            [124, 445, 62, 115, 124, 340, 6, 0, 1.5, 0],
            [898, 445, 62, 115, 898, 340, 6, 0, 1.5, 0.7],
            [285, 190, 190, 135, 420, 260, 4, 0, 1.2, 1, 0.3],
            [730, 190, 150, 115, 600, 160, 3.5, 0, 1.1, 2.2, 0.3],
            [165, 610, 170, 150, 290, 640, 4, 0, 1.3, 3, 0.35],
            [310, 830, 180, 120, 190, 740, 3, 0, 1.2, 4, 0.35],
            [700, 690, 210, 180, 720, 800, 0, 0.014, 1.6, 0, 0.5]
        ]
    },
    vcrystal: {
        file: 'crystal', wave: 0, depth: 1.3, shine: 1, light: 0.22,
        glow: '#8C5CFF', back: '#7A5CFF', dust: 'spark', color: '#E2D4FF',
        bones: [
            [235, 235, 250, 250, 350, 340, 0, 0.022, 1.2, 0, 0.3],
            [780, 770, 260, 250, 680, 680, 0, 0.022, 1.2, 1.6, 0.3],
            [800, 200, 130, 130, 740, 270, 0, 0.02, 1.2, 3],
            [220, 840, 130, 130, 280, 770, 0, 0.02, 1.2, 4]
        ]
    },
    vsakura: {
        file: 'sakura', wave: 7, depth: 1, shine: 1, light: 0.75,
        glow: '#FFC4DA', back: '#FF9CC0', dust: 'petals',
        bones: [
            [747, 200, 115, 120, 750, 285, 5, 0.015, 2.3, 0, 0.5],
            [250, 880, 130, 120, 250, 770, 7, 0, 1.6, 0],
            [290, 280, 250, 240, 330, 400, 1.6, 0, 1.1, 1, 0.5],
            [760, 760, 260, 230, 660, 800, 1.6, 0, 1.1, 2.4, 0.5]
        ]
    },
    vmech: {
        file: 'mech', wave: 0, depth: 1.2, shine: 1.3, light: 0.75,
        glow: '#4FC3FF', back: '#2393F1', dust: 'jet', color: '#5CC8FF',
        bones: [
            [95, 560, 105, 220, 175, 440, 5, 0, 1.4, 0],
            [929, 560, 105, 220, 849, 440, -5, 0, 1.4, 0],
            [512, 130, 230, 130, 512, 220, 0, 0.022, 1.4, 1, 0.6]
        ]
    },
    vsea: {
        file: 'sea', wave: 10, depth: 1, shine: 1, light: 0.75,
        glow: '#CFF6FF', back: '#1C8FB8', dust: 'bubble', color: '#BDEBFF',
        bones: [
            [780, 290, 200, 230, 830, 250, 3, 0, 1.7, 0, 0.5],
            [800, 440, 110, 120, 870, 350, 6, 0, 1.7, 0.9, 0.4],
            [210, 720, 140, 190, 230, 790, 4, 0, 2, 2, 0.5]
        ]
    },
    vwitch: {
        file: 'witch', wave: 6, depth: 1, shine: 1, light: 0.75,
        glow: '#FFC85A', back: '#8C4DFF', dust: 'spark', color: '#FFE28A',
        bones: [
            [185, 160, 150, 125, 290, 250, 4, 0, 1.2, 0],
            [728, 235, 105, 110, 728, 140, 4, 0, 1.4, 0],
            [764, 370, 55, 105, 752, 270, 8, 0, 1.4, 0.8],
            [275, 605, 30, 46, 275, 640, 9, 0.09, 6.1, 0],
            [323, 668, 30, 42, 323, 700, 9, 0.09, 7.3, 2],
            [364, 653, 30, 42, 364, 690, 9, 0.09, 6.7, 4]
        ]
    },
    vdemon: {
        file: 'demon', wave: 3, depth: 1.2, shine: 1.2, light: 0.75,
        glow: '#FF5A2A', back: '#B3121C', dust: 'ember', color: '#FF7A3A',
        bones: [
            [130, 555, 190, 380, 235, 590, 5, 0, 1.5, 0],
            [894, 555, 190, 380, 789, 590, -5, 0, 1.5, 0],
            [512, 860, 110, 140, 512, 860, 0, 0.035, 2.2, 0, 0.6]
        ]
    },
    vsweet: {
        file: 'sweet', wave: 3, depth: 1, shine: 1.2, light: 0.75,
        glow: '#FFD1E3', back: '#FF9CC0', dust: 'crumbs',
        bones: [
            [785, 770, 190, 140, 800, 850, 3, 0.02, 2.1, 0, 0.5],
            [802, 208, 125, 115, 802, 208, 7, 0.02, 1.5, 1, 0.5],
            [240, 222, 150, 150, 190, 290, 2.5, 0.012, 1.8, 2, 0.5],
            [885, 362, 75, 85, 880, 420, 5, 0, 1.9, 3, 0.5],
            [128, 650, 80, 85, 130, 710, 4, 0, 1.9, 4, 0.5]
        ]
    },
    vwolf: {
        file: 'wolf', wave: 0, depth: 0.95, shine: 1.5, light: 0.4, relief: 0.9,
        glow: '#8FE0FF', back: '#8FA9C4', dust: 'snow', color: '#F2F8FF',
        lid: '#6C6F75',
        eyes: [[208, 242, 17, 14], [274, 242, 17, 14]],
        bones: [
            [245, 240, 175, 190, 330, 330, 2.6, 0, 1, 0, 0.72],
            [170, 160, 42, 58, 185, 205, 6, 0, 4.1, 0],
            [350, 170, 130, 130, 350, 290, 0, 0.022, 1.1, 1],
            [790, 790, 235, 235, 880, 590, 4, 0, 1.3, 0, 0.58],
            [211, 845, 42, 58, 211, 800, 9, 0, 1.9, 0],
            [267, 895, 42, 72, 267, 825, 7, 0, 1.6, 1],
            [321, 870, 42, 60, 321, 795, 9, 0, 1.9, 2.2],
            [512, 850, 150, 130, 512, 930, 0, 0.02, 1.4, 0, 0.7]
        ]
    },
    vkitten: {
        file: 'kitten', wave: 0, depth: 1.1, shine: 1.1, light: 0.5, relief: 0.8,
        glow: '#8FE0FF', back: '#2393F1', dust: 'spark', color: '#FFE28A',
        lid: '#222225',
        eyes: [
            [727, 628, 56, 76], [843, 642, 56, 77], [247, 209, 21, 24, 1], [293, 186, 21, 23, 1],
            [168, 280, 15, 18, 2], [193, 260, 15, 18, 2], [362, 159, 15, 17, 3], [391, 147, 15, 17, 3]
        ],
        bones: [
            [785, 620, 225, 185, 780, 745, 3.4, 0, 1.1, 0, 0.74],
            [840, 845, 105, 95, 845, 775, 9, 0, 1.9, 0, 0.72],
            [245, 870, 105, 105, 270, 782, 8, 0, 2.4, 0, 0.66],
            [267, 190, 88, 82, 285, 245, 5, 0.05, 1.7, 1, 0.62],
            [172, 268, 62, 62, 200, 300, 7, 0.05, 2.1, 2.4, 0.62],
            [373, 150, 62, 58, 390, 185, 7, 0.05, 1.9, 4, 0.62],
            [680, 560, 62, 75, 715, 610, 4, 0, 4.3, 0, 0.74],
            [925, 590, 62, 80, 890, 640, 4, 0, 3.7, 2, 0.74]
        ]
    },
    vsamurai: {
        file: 'samurai', wave: 0, depth: 1.2, shine: 1.3, light: 0.75,
        glow: '#FFC85A', back: '#B3121C', dust: 'petals',
        bones: [
            [195, 810, 90, 160, 195, 690, 5, 0, 1.6, 0, 0.6],
            [828, 810, 90, 160, 828, 690, 5, 0, 1.6, 0.7, 0.6],
            [155, 440, 110, 165, 190, 315, 2.6, 0, 1.3, 0, 0.8],
            [869, 440, 110, 165, 834, 315, -2.6, 0, 1.3, 0, 0.8],
            [512, 120, 200, 125, 512, 205, 0, 0.02, 1.3, 1, 0.8],
            [512, 865, 75, 75, 512, 865, 0, 0.03, 1.3, 2, 0.7]
        ]
    },
    vmoon: {
        file: 'rabbit', shape: 'round', wave: 7, depth: 1.1, shine: 1, light: 0.4,
        glow: '#FFE9B0', back: '#4B5FD6', dust: 'spark', color: '#FFF1C4',
        bones: [
            [812, 555, 55, 75, 800, 625, 6, 0, 2.6, 1, 0.5],
            [870, 580, 60, 75, 830, 640, 5, 0, 2.6, 1.7, 0.5],
            [294, 330, 55, 125, 294, 240, 9, 0, 1.5, 0],
            [348, 280, 45, 85, 348, 215, 9, 0, 1.8, 1],
            [660, 210, 260, 230, 440, 190, 3, 0, 1.2, 0, 0.5],
            [290, 770, 270, 190, 330, 860, 1.6, 0.02, 1, 2, 0.55]
        ]
    },
    vramen: {
        file: 'ramen', shape: 'round', wave: 0, depth: 1.1, shine: 1.1, light: 0.75, relief: 0.7,
        glow: '#FFD9A0', back: '#C8452E', dust: 'vapor', color: '#FFF4E4',
        from: [[225, 650], [330, 760], [290, 220], [760, 210]],
        lid: '#2A2729',
        eyes: [[717, 702, 43, 55], [829, 723, 48, 57]],
        bones: [
            [783, 690, 190, 170, 795, 805, 3, 0, 1.2, 0, 0.67],
            [915, 815, 95, 110, 880, 885, 9, 0, 1.9, 0, 0.55],
            [770, 265, 270, 250, 860, 350, 1.8, 0, 1.4, 1, 0.55],
            [289, 246, 66, 66, 289, 246, 11, 0, 1.2, 0, 0.5],
            [325, 780, 90, 85, 325, 830, 4, 0.02, 1.7, 2, 0.58],
            [700, 610, 55, 65, 725, 650, 4, 0, 4.1, 0, 0.6],
            [910, 655, 60, 70, 880, 690, 4, 0, 3.6, 2, 0.6]
        ]
    },
    vforest: {
        file: 'forest', shape: 'round', wave: 7, depth: 1.1, shine: 1, light: 0.6,
        glow: '#6FF0E4', back: '#1F9A84', dust: 'wisp', color: '#FFE58A',
        bones: [
            [97, 530, 62, 105, 97, 437, 8, 0, 1.6, 0, 0.36],
            [926, 475, 62, 105, 926, 382, 8, 0, 1.6, 0.9, 0.36],
            [690, 775, 150, 115, 700, 870, 0, 0.028, 1.5, 0, 0.76],
            [735, 830, 115, 70, 795, 790, 3.5, 0, 1.5, 0.6, 0.84],
            [255, 670, 110, 95, 270, 770, 3, 0.02, 1.3, 0, 0.7],
            [790, 195, 95, 95, 780, 280, 4, 0.02, 1.4, 2, 0.55],
            [185, 205, 120, 120, 240, 295, 4, 0, 1.2, 1],
            [890, 710, 95, 115, 815, 760, 4, 0, 1.2, 2.4]
        ]
    },
    vmoths: {
        file: 'moths', shape: 'round', wave: 0, depth: 1, shine: 1.6, light: 0.45,
        glow: '#BFE4FF', back: '#8FA9C4', dust: 'wisp', color: '#CFEAFF',
        bones: [
            [330, 190, 240, 260, 503, 170, 6, 0, 2.3, 0, 0.64],
            [694, 190, 240, 260, 521, 170, -6, 0, 2.3, 0, 0.64],
            [512, 92, 62, 42, 512, 118, 5, 0, 3.4, 0],
            [200, 715, 95, 95, 262, 722, 7, 0, 2.7, 1, 0.7],
            [330, 750, 95, 85, 268, 722, -7, 0, 2.7, 1, 0.7],
            [282, 925, 42, 80, 282, 830, 8, 0, 1.7, 0],
            [741, 925, 42, 80, 741, 830, 8, 0, 1.7, 1],
            [773, 716, 150, 145, 773, 716, 2.4, 0.025, 1.2, 0, 0.7]
        ]
    },
    vcosmos: {
        file: 'cosmos', shape: 'round', wave: 0, depth: 1.2, shine: 1.1, light: 0.75,
        glow: '#B78CFF', back: '#5B3FD6', dust: 'spark', color: '#E2D4FF',
        bones: [
            [240, 265, 185, 185, 240, 265, 4, 0, 0.8, 0, 0.78],
            [222, 779, 92, 92, 222, 779, 16, 0, 0.6, 0, 0.68],
            [786, 233, 96, 96, 786, 233, -14, 0, 0.5, 1, 0.66],
            [795, 790, 175, 190, 870, 640, 5, 0, 1.1, 0, 0.78],
            [915, 492, 88, 88, 870, 560, 7, 0.05, 2.3, 0, 0.72],
            [310, 126, 44, 44, 310, 126, 16, 0.06, 1.9, 0],
            [890, 308, 38, 38, 890, 308, 16, 0.06, 2.2, 1],
            [126, 716, 44, 44, 126, 716, 16, 0.06, 1.7, 2]
        ]
    },
    vmagical: {
        file: 'magical', shape: 'round', wave: 0, depth: 0.95, shine: 0.8, light: 0.75, relief: 0.5,
        glow: '#FF7FB8', back: '#FF9CC0', dust: 'heart', color: '#FFB3D3',
        bones: [
            [140, 310, 165, 200, 238, 385, 7, 0, 1.7, 0, 0.68],
            [884, 310, 165, 200, 786, 385, -7, 0, 1.7, 0, 0.68],
            [512, 155, 100, 90, 512, 155, 0, 0.045, 2.4, 0, 0.8],
            [355, 935, 95, 85, 450, 895, 7, 0, 1.6, 0],
            [669, 935, 95, 85, 574, 895, -7, 0, 1.6, 0.6],
            [512, 828, 175, 95, 512, 836, 0, 0.03, 1.6, 1, 0.66],
            [792, 825, 72, 125, 787, 735, 9, 0, 1.8, 0, 0.4],
            [205, 730, 150, 190, 250, 800, 3, 0, 1.4, 2, 0.66]
        ]
    },
    vgears: {
        file: 'gears', shape: 'round', wave: 0, depth: 1, shine: 1.2, light: 0.75,
        glow: '#5CD6FF', back: '#C98A3C', dust: 'steam', color: '#E8EDF2',
        bones: [],
        top: {
            file: 'wheels', wave: 0, depth: 1, shine: 0.8, light: 0.4,
            glow: '#5CD6FF',
            bones: [
                [249, 239.5, 135, 135, 249, 239.5, 0, 0, 0.5, 0, -9],
                [877.5, 513, 130, 130, 877.5, 513, 0, 0, -0.62, 0, -9],
                [266.5, 794, 130, 130, 266.5, 794, 0, 0, 0.56, 0, -9]
            ]
        }
    },
    vmimic: {
        file: 'mimic', shape: 'sq', wave: 0, depth: 1.1, shine: 1, light: 0.75,
        glow: '#FFC93C', back: '#B8742A', dust: 'spark', color: '#FFE28A',
        eyes: [[393, 166, 78, 58], [637, 166, 78, 58]],
        bones: [
            [800, 870, 190, 170, 700, 780, 7, 0.025, 1.9, 0, 0.6],
            [512, 290, 330, 110, 512, 225, 0, 0.07, 1.3, 0, 0.55],
            [512, 120, 280, 100, 512, 200, 0, 0.018, 1.3, 1],
            [400, 840, 110, 80, 400, 790, 3, 0, 1.6, 2, 0.5]
        ]
    },
    vgrimoire: {
        file: 'grimoire', shape: 'sq', wave: 0, depth: 1, shine: 1, light: 0.9,
        glow: '#B45CFF', back: '#6A35B8', dust: 'wisp', color: '#C79BFF',
        lid: '#5B3A5C',
        eyes: [[511, 174, 70, 31]],
        bones: [
            [506, 174, 60, 42, 506, -600, 0.8, 0, 0.9, 0],
            [75, 510, 85, 130, 92, 420, 7, 0, 1.7, 0, 0.66],
            [317, 955, 55, 85, 317, 888, 7, 0.02, 1.8, 0, 0.5],
            [393, 950, 55, 85, 393, 888, 7, 0.02, 1.8, 1, 0.5],
            [685, 930, 55, 55, 706, 895, 16, 0, 2.1, 0, 0.5],
            [788, 940, 70, 65, 752, 895, 12, 0, 1.7, 1, 0.5]
        ]
    },
    vcastle: {
        file: 'castle', shape: 'sq', wave: 0, depth: 1.2, shine: 0.7, light: 0.8, relief: 0.6,
        glow: '#FFD48A', back: '#5CB8FF', dust: 'fall', color: '#F2FAFF',
        from: [[287, 850, 935], [737, 850, 935]],
        bones: [
            [252, 80, 92, 46, 183, 76, 7, 0.03, 3.1, 0],
            [917, 80, 92, 46, 848, 76, 7, 0.03, 3.1, 0.8],
            [165, 765, 150, 100, 165, -500, 0.9, 0, 0.8, 0, 0.86],
            [860, 765, 150, 100, 860, -500, 0.9, 0, 0.8, 2.4, 0.86],
            [735, 225, 95, 75, 790, 175, 3, 0.02, 1.5, 0, 0.66],
            [868, 460, 50, 65, 840, 530, 5, 0, 1.6, 1, 0.8],
            [512, 95, 70, 40, 512, 120, 0, 0.03, 1.6, 0]
        ],
        top: {
            file: 'clock', wave: 0, depth: 1.2, shine: 0.7, light: 0.75, relief: 0.6,
            glow: '#FFD48A',
            bones: [[512, 180, 95, 95, 512, 180, 0, 0, 0.5, 0, -9]]
        }
    },
    vknight: {
        file: 'knight', shape: 'sq', wave: 0, depth: 1.2, shine: 1.7, light: 1,
        glow: '#7FD6FF', back: '#8FA9C4', dust: 'spark', color: '#EAF6FF',
        bones: [
            [610, 82, 170, 66, 508, 105, 5, 0.03, 1.9, 0],
            [165, 530, 100, 145, 182, 405, 5, 0, 1.6, 0, 0.6],
            [859, 530, 100, 145, 842, 405, 5, 0, 1.6, 0.7, 0.6],
            [512, 200, 120, 130, 512, 290, 1.8, 0, 1.1, 0, 0.88],
            [210, 260, 130, 170, 260, 260, 0, 0.018, 1.3, 0, 0.8],
            [814, 260, 130, 170, 764, 260, 0, 0.018, 1.3, 0, 0.8],
            [512, 840, 120, 130, 512, 840, 0, 0.025, 1.5, 1, 0.84]
        ]
    },
    vtv: {
        file: 'tv', shape: 'sq', wave: 0, depth: 1, shine: 1.1, light: 0.75, relief: 0.55,
        glow: '#FFE2A8', back: '#A8673A', dust: 'note',
        from: [[512, 880], [715, 60], [712, 90]],
        lid: '#29292C',
        eyes: [[340, 99, 26, 33], [404, 99, 26, 33], [673, 886, 20, 23, 1], [723, 886, 20, 23, 1]],
        bones: [
            [373, 92, 115, 100, 370, 150, 5, 0, 1.2, 0, 0.8],
            [95, 345, 85, 130, 135, 235, 9, 0, 1.8, 0, 0.86],
            [672, 90, 50, 70, 700, 142, 5, 0, 2.6, 0],
            [756, 85, 55, 75, 722, 142, 5, 0, 2.6, 1.4],
            [697, 885, 95, 85, 697, 945, 4, 0.04, 2.2, 1, 0.76],
            [283, 891, 42, 42, 283, 891, 32, 0, 0.8, 0],
            [374, 891, 42, 42, 374, 891, -32, 0, 0.6, 1]
        ]
    },
    vstall: {
        file: 'stall', shape: 'sq', wave: 0, depth: 1, shine: 1, light: 0.7,
        glow: '#FF8A3C', back: '#D2452A', dust: 'vapor', color: '#F4ECE0',
        from: [[400, 790], [322, 752], [330, 760]],
        bones: [
            [111, 440, 85, 150, 111, 300, 5, 0, 1.5, 0, 0.7],
            [913, 440, 85, 150, 913, 300, 5, 0, 1.5, 0.8, 0.7],
            [340, 300, 120, 75, 340, 245, 3, 0.03, 1.7, 0],
            [512, 300, 120, 75, 512, 245, 3, 0.03, 1.7, 1.1],
            [684, 300, 120, 75, 684, 245, 3, 0.03, 1.7, 2.2],
            [782, 152, 34, 46, 790, 122, 11, 0, 2.1, 0, 0.6],
            [747, 818, 32, 32, 747, 800, 12, 0, 2.6, 0, 0.62]
        ]
    },
    varcade: {
        file: 'arcade', shape: 'sq', wave: 0, depth: 1, shine: 1.2, light: 1.1,
        glow: '#FF6BE0', back: '#7A3CFF', dust: 'pixel', color: '#7DF3FF',
        bones: [
            [180, 765, 95, 105, 180, 880, 6.5, 0, 2.7, 0, 0.8],
            [170, 200, 190, 170, 175, 220, 5, 0.02, 2.2, 0, 0.55],
            [845, 200, 190, 170, 840, 220, -5, 0.02, 2.2, 0, 0.55],
            [512, 112, 95, 95, 512, 112, 0, 0.05, 2.4, 0, 0.6],
            [600, 940, 130, 60, 600, 900, 2, 0.02, 1.7, 1, 0.5]
        ]
    }
};

const VERTEX = `#version 300 es
out vec2 v;
void main() {
    vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
    v = vec2(q.x, 1. - q.y);
    gl_Position = vec4(q * 2. - 1., 0, 1);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v;
out vec4 o;
uniform sampler2D C, W;
uniform float t, wave, depth, shine, light, relief;
uniform vec2 L;
uniform vec3 glow;
uniform vec4 lid;
uniform vec4 A[8], B[8], E[8];
uniform float D[8], Q[8];
uniform int n, m;

// Из какой точки рисунка взять цвет: кости, качание, поворот
vec2 warp(vec2 q) {
    vec2 p = q;
    for (int k = 0; k < 3; k++) {
        vec4 w = textureLod(W, p, 2.6);
        vec2 s = vec2(0);
        for (int i = 0; i < n; i++) {
            vec2 e = (q - A[i].xy) / A[i].zw;
            float f = D[i] < -5. ? step(length(e), 1.) : smoothstep(1., .45, length(e)) * smoothstep(D[i] - .18, D[i] + .06, w.r);
            if (f <= 0.) continue;
            vec2 r = q - B[i].xy;
            float a = -B[i].z;
            s += f * (mat2(cos(a), sin(a), -sin(a), cos(a)) * r / (1. + B[i].w) - r);
        }
        s += wave * w.g * vec2(sin(t * 1.35 + q.y * 9. + q.x * 4.), cos(t * 1.1 + q.x * 8.)) / 1024.;
        s -= L * (w.r - .32) * depth * .034;
        p = q + s;
    }
    // Глаз сжимается к линии нижнего века
    if (lid.a < .5) for (int i = 0; i < m; i++) if (Q[i] > 0.) {
        vec2 e = (p - E[i].xy) / E[i].zw;
        if (abs(e.y) < 1.) {
            float k = Q[i] * smoothstep(1., .72, abs(e.x));
            p.y = E[i].y + E[i].w * sign(e.y) * pow(abs(e.y), 1. - .86 * k);
        }
    }
    return p;
}

void main() {
    vec2 p = warp(v);
    vec4 c = texture(C, p), w = texture(W, p);
    float e = 1.6 / 384.;

    // Веко опускается поверх глаза и закрывает его свечение, снизу остаётся светлая дужка
    float closed = 0.;
    if (lid.a > .5) for (int i = 0; i < m; i++) if (Q[i] > 0.) {
        vec2 y = (p - E[i].xy) / E[i].zw;
        float k = (Q[i] * 1.8 - 1.) * sqrt(max(0., 1. - y.x * y.x));
        k = smoothstep(1., .95, length(y)) * smoothstep(k + .04, k - .04, y.y);
        closed = max(closed, k);
        c.rgb = mix(c.rgb, lid.rgb * (1.1 - .3 * y.y) * c.a, k);
    }
    w.b *= 1. - closed;

    // Свет слева сверху, блики и полоса, которая пробегает по рамке
    vec3 N = normalize(vec3(
        texture(W, p - vec2(e, 0)).r - texture(W, p + vec2(e, 0)).r,
        texture(W, p - vec2(0, e)).r - texture(W, p + vec2(0, e)).r,
        .16
    ));
    vec3 l0 = normalize(vec3(-.45, -.6, .9)), l = normalize(vec3(-.45 + L.x * 1.1, -.6 + L.y * 1.1, .8)), h = normalize(l + vec3(0, 0, 1));
    c.rgb *= clamp(1. + (dot(N.xy, l.xy - l0.xy) * .8 + (w.r - .5) * .16) * relief, .45, 1.6);
    float g = pow(max(dot(N, h), 0.), 26.), z = fract(t * .11) * 3.2 - .6, b = smoothstep(.13, 0., abs(p.x * .8 + p.y * .6 - z));
    c.rgb += c.a * shine * (g * (1. - abs(N.z)) * .7 + b * (.12 + .5 * g)) * mix(vec3(1), c.rgb, .35);

    // Свечение и его ореол
    float pulse = .55 + .45 * sin(t * 2.1 + p.x * 7. + p.y * 4.);
    c.rgb += c.rgb * w.b * pulse * light;
    float halo = min(.5, textureLod(W, p, 3.2).b * .5 + textureLod(W, p, 4.6).b * .9);
    c += vec4(glow, .35) * halo * (.35 + .5 * pulse) * (1. - c.a * .7);

    // Тень
    float s = 0.;
    for (int i = 0; i < 4; i++) s += textureLod(C, p - vec2(.004 - L.x * .006, .010 - L.y * .006) * float(i + 1) * .8, 2.2).a;
    c += (1. - clamp(c.a, 0., 1.)) * vec4(0, 0, 0, s * .15);

    o = clamp(c, 0., 1.);
    o.a = max(o.a, max(o.r, max(o.g, o.b)));
}`;

const UNIFORMS = ['C', 'W', 't', 'wave', 'depth', 'shine', 'light', 'relief', 'lid', 'L', 'glow', 'A', 'B', 'D', 'E', 'Q', 'n', 'm'];

/**
 * Один холст WebGL на все рамки страницы: число таких холстов в браузере ограничено
 */
const painter = {
    files: {},
    size: 0,

    /** null — WebGL нет, рамка показывается без движения */
    open() {
        if (this.gl !== undefined) return this.gl;

        this.canvas = document.createElement('canvas');
        const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
        if (!gl) return this.gl = null;

        this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        this.canvas.addEventListener('webglcontextrestored', () => {
            this.files = {};
            this.setup(gl);
        });

        return this.gl = this.setup(gl) ? gl : null;
    },

    setup(gl) {
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('[frame]', gl.getProgramInfoLog(program));
            return false;
        }

        gl.useProgram(program);
        gl.bindVertexArray(gl.createVertexArray());
        this.at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
        gl.uniform1i(this.at.C, 0);
        gl.uniform1i(this.at.W, 1);
        gl.enable(gl.SCISSOR_TEST);
        return true;
    },

    load(file) {
        if (this.files[file]) return this.files[file];

        const entry = this.files[file] = { ready: false, image: null, textures: [] };

        Promise.all([`${FILES}${file}.webp`, `${FILES}${file}-w.webp`].map((src) => loadImage(src))).then((images) => {
            // Не загрузилась — аватар остаётся без рамки
            if (images.includes(null)) return;

            const gl = this.open();
            entry.image = images[0];
            if (gl) entry.textures = images.map((image, i) => this.texture(gl, image, i === 0));
            entry.ready = true;
        });

        return entry;
    },

    texture(gl, image, premultiply) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return gl.getParameter(gl.TEXTURE_BINDING_2D);
    },

    /**
     * Слой рамки на холст f; size — сторона в точках экрана
     * @returns {boolean} false — рисунок ещё загружается
     */
    paint(f, volume, t, lean, size) {
        const entry = this.load(volume.file);
        if (!entry.ready) return false;

        if (this.gl && !this.gl.isContextLost()) {
            this.render(entry, volume, t, lean, size);
            f.drawImage(this.canvas, 0, this.size - size, size, size, -HALF, -HALF, HALF * 2, HALF * 2);
        } else {
            f.drawImage(entry.image, -HALF, -HALF, HALF * 2, HALF * 2);
        }

        return volume.top ? this.paint(f, volume.top, t, lean, size) : true;
    },

    render({ textures }, volume, t, lean, size) {
        const { gl, at } = this;
        if (size > this.size) this.size = this.canvas.width = this.canvas.height = size;

        const A = new Float32Array(32);
        const B = new Float32Array(32);
        const D = new Float32Array(8);
        const E = new Float32Array(32);
        const Q = new Float32Array(8);
        const eyes = volume.eyes ?? [];

        volume.bones.forEach(([x, y, rx, ry, px, py, angle, stretch, speed, phase, depth], i) => {
            const q = Math.sin(t * speed + phase);
            A.set([x, y, rx, ry].map((v) => v / SIZE), i * 4);
            B.set([px / SIZE, py / SIZE, depth < -5 ? t * speed % (Math.PI * 2) : angle * Math.PI / 180 * q, stretch * q], i * 4);
            D[i] = depth || -1;
        });
        eyes.forEach(([x, y, rx, ry, whose = 0], i) => {
            E.set([x, y, rx, ry].map((v) => v / SIZE), i * 4);
            Q[i] = blink(t, whose);
        });

        gl.viewport(0, 0, size, size);
        gl.scissor(0, 0, size + 3, size + 3);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        textures.forEach((texture, i) => {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, texture);
        });

        gl.uniform1f(at.t, t);
        gl.uniform1f(at.wave, volume.wave);
        gl.uniform1f(at.depth, volume.depth);
        gl.uniform1f(at.shine, volume.shine);
        gl.uniform1f(at.light, volume.light);
        gl.uniform1f(at.relief, volume.relief ?? 1);
        gl.uniform4fv(at.lid, volume.lid ? [...channels(volume.lid).map((x) => x / 255), 1] : [0, 0, 0, 0]);
        gl.uniform2fv(at.L, lean);
        gl.uniform3fv(at.glow, channels(volume.glow).map((x) => x / 255));
        gl.uniform4fv(at.A, A);
        gl.uniform4fv(at.B, B);
        gl.uniform4fv(at.E, E);
        gl.uniform1fv(at.D, D);
        gl.uniform1fv(at.Q, Q);
        gl.uniform1i(at.n, volume.bones.length);
        gl.uniform1i(at.m, eyes.length);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
};

/** Моргает раз в 3–6 секунд, изредка дважды; whose — номер зверька, у каждого своё время */
function blink(t, whose) {
    const time = t + whose * 1.7;
    const n = Math.floor(time / 4.6);
    const at = time - n * 4.6 - 1 - hash(n + whose * 31) * 2.4;
    const once = (x) => Math.max(0, 1 - Math.abs(x / .13 - 1));

    return Math.min(1, 1.5 * Math.max(once(at), hash(n + 9 + whose * 31) < .3 ? once(at - .34) : 0));
}

/** Где указатель мыши и когда он двигался */
let mouse = null;
addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY, performance.now()];
}, { passive: true });

export class VolumeFrame extends Frame {
    paint(g, f, t, dt) {
        const volume = VOLUMES[this.kind];
        // Первый кадр — с середины движения
        const time = t + 20;

        dot(g, volume.back, 0, 0, 165, .3 + .06 * Math.sin(t * 1.7));
        this.ready = painter.paint(f, volume, time, this.lean(time, dt), this.size);
        this[volume.dust](g, f, dt, volume);
    }

    /** Рамка поворачивается к указателю, а без него медленно покачивается */
    lean(t, dt) {
        const near = mouse && this.at && !this.calm && performance.now() - mouse[2] < 4000;
        const to = near
            ? [0, 1].map((i) => Math.max(-1, Math.min(1, (mouse[i] - this.at[i]) / 320)))
            : [Math.sin(t * .7) * .65, Math.cos(t * .53) * .5];

        this.turn ??= to;
        return this.turn = this.turn.map((x, i) => x + (to[i] - x) * Math.min(1, dt / 160));
    }

    /** Частицы у края: rate — сколько в секунду, k — поверх аватара или позади */
    scatter(rate, dt, make) {
        this.add(rate, dt, () => ({
            a: 0, s: rand(0, 6), w: rand(-2, 2), k: Math.random() < .45,
            ...make(this.pt(rand(0, 240), rand(4, 26)))
        }));
    }

    petals(g, f, dt) {
        this.scatter(3.2, dt, () => ({ x: rand(-120, 90), y: rand(-130, -60), vx: rand(6, 20), vy: rand(24, 42), l: rand(3.4, 5), r: rand(4, 7), c: Math.random() < .5 ? '#FFC4DA' : '#FF9CC0' }));
        this.move(dt, (p, q) => this.petal(p.k ? f : g, p, q));
    }

    ember(g, f, dt, v) {
        this.scatter(16, dt, ([x, y]) => ({ x, y, vx: rand(-8, 8), vy: rand(-55, -22), l: rand(.9, 2), r: rand(2.5, 5) }));
        this.move(dt, (p, q) => {
            const c = p.k ? f : g;
            c.globalCompositeOperation = 'lighter';
            dot(c, v.color, p.x + Math.sin(p.a * 4 + p.s) * 5, p.y, p.r * 2 * (1 - q * .5), 1 - q);
            c.globalCompositeOperation = 'source-over';
        });
    }

    spark(g, f, dt, v) {
        this.scatter(4, dt, ([x, y]) => ({ x, y, vy: -6, l: rand(.8, 1.5), r: rand(6, 12) }));
        this.move(dt, (p, q) => spark(p.k ? f : g, p.x, p.y, p.r * Math.sin(q * Math.PI), v.color, Math.sin(q * Math.PI)));
    }

    wisp(g, f, dt, v) {
        this.scatter(3, dt, ([x, y]) => ({ x, y, vx: rand(-6, 6), vy: rand(-26, -12), l: rand(1.6, 2.8), r: rand(7, 12) }));
        this.move(dt, (p, q) => {
            const c = p.k ? f : g;
            c.globalCompositeOperation = 'lighter';
            const X = p.x + Math.sin(p.a * 3 + p.s) * 6;
            const z = Math.sin(q * Math.PI);
            dot(c, v.color, X, p.y, p.r * z, .8 * z);
            dot(c, '#FFFFFF', X, p.y, p.r * .4 * z, z);
            c.globalCompositeOperation = 'source-over';
        });
    }

    bubble(g, f, dt, v) {
        this.scatter(4, dt, ([x, y]) => ({ x, y, vx: rand(-5, 5), vy: rand(-30, -14), l: rand(1.2, 2.4), r: rand(2, 5) }));
        this.move(dt, (p, q) => {
            const c = p.k ? f : g;
            c.globalAlpha = Math.sin(q * Math.PI) * .9;
            c.lineWidth = 1.2;
            c.strokeStyle = v.color;
            c.beginPath();
            c.arc(p.x + Math.sin(p.a * 3 + p.s) * 4, p.y, p.r, 0, 7);
            c.stroke();
            c.globalAlpha = 1;
        });
    }

    /** Точка рисунка, откуда выходят пар и ноты */
    source({ from }) {
        const point = from[Math.random() * from.length | 0];
        return point.map((x) => (x - SIZE / 2) / (SIZE / 2) * HALF + rand(-5, 5));
    }

    note(g, f, dt, v) {
        this.add(1.3, dt, () => {
            const [x, y] = this.source(v);
            return { x, y, vx: rand(-16, 16), vy: rand(-30, -18), a: 0, s: rand(0, 6), l: rand(1.8, 2.6), r: rand(5, 7.5), k: Math.random() < .5, c: ['#8FD8FF', '#FFE28A', '#FF9CC0'][Math.random() * 3 | 0] };
        });
        this.move(dt, (p, q) => {
            const r = p.r;
            f.save();
            f.translate(p.x + Math.sin(p.a * 3 + p.s) * 5, p.y);
            f.rotate(Math.sin(p.a * 2 + p.s) * .3);
            f.globalAlpha = Math.min(1, q * 6, (1 - q) * 3);
            f.fillStyle = f.strokeStyle = p.c;
            f.lineWidth = r * .3;
            f.lineCap = 'round';

            // k — две ноты под одной чертой, иначе одна с хвостиком
            f.beginPath();
            f.ellipse(0, r, r * .62, r * .46, -.4, 0, 7);
            if (p.k) f.ellipse(r * 1.6, r * .7, r * .62, r * .46, -.4, 0, 7);
            f.fill();
            f.beginPath();
            f.moveTo(r * .5, r * .9);
            f.lineTo(r * .5, -r);
            if (p.k) {
                f.lineTo(r * 2.1, -r * 1.3);
                f.lineTo(r * 2.1, r * .6);
            } else {
                f.quadraticCurveTo(r * 1.5, -r * .5, r * 1.2, r * .2);
            }
            f.stroke();
            f.restore();
        });
    }

    heart(g, f, dt, v) {
        this.scatter(3, dt, ([x, y]) => ({ x, y, vx: rand(-6, 6), vy: rand(-26, -13), l: rand(1.6, 2.6), r: rand(3.5, 6) }));
        this.move(dt, (p, q) => {
            const c = p.k ? f : g;
            const r = p.r * Math.min(1, q * 5);
            c.save();
            c.translate(p.x + Math.sin(p.a * 2.6 + p.s) * 5, p.y);
            c.rotate(Math.sin(p.a * 2 + p.s) * .3);
            c.globalAlpha = Math.min(1, (1 - q) * 2.5);
            c.fillStyle = v.color;
            c.beginPath();
            c.moveTo(0, r);
            c.bezierCurveTo(-r * 1.9, -r * .3, -r * .9, -r * 1.4, 0, -r * .5);
            c.bezierCurveTo(r * .9, -r * 1.4, r * 1.9, -r * .3, 0, r);
            c.fill();
            c.restore();
        });
    }

    snow(g, f, dt, v) {
        this.add(9, dt, () => ({ x: rand(-150, 150), y: rand(-150, -90), vx: rand(-9, 9), vy: rand(16, 38), a: 0, s: rand(0, 6), l: rand(4, 7), r: rand(1.3, 3.2), k: Math.random() < .4 }));
        this.move(dt, (p, q) => dot(p.k ? f : g, v.color, p.x + Math.sin(p.a * 1.4 + p.s) * 8, p.y, p.r * 1.6, Math.min(1, q * 8, (1 - q) * 4)));
    }

    /** Водопад: струи сверху вниз и брызги у дна */
    fall(g, f, dt, v) {
        const to = (x) => (x - SIZE / 2) / (SIZE / 2) * HALF;

        this.add(15, dt, () => {
            const [x, top, bottom] = v.from[Math.random() * v.from.length | 0];
            if (Math.random() < .35) {
                return { splash: true, x: to(x) + rand(-9, 9), y: to(bottom), vx: rand(-9, 9), vy: rand(-7, -2), a: 0, l: rand(1, 1.8), r: rand(6, 11) };
            }

            const l = rand(.5, .8);
            return { x: to(x + rand(-15, 15)), y: to(top), vx: 0, vy: (to(bottom) - to(top)) / l, a: 0, l, r: rand(3, 7) };
        });
        this.move(dt, (p, q) => {
            if (p.splash) return dot(f, v.color, p.x, p.y, p.r * (.6 + q), Math.sin(q * Math.PI) * .4);

            f.globalAlpha = Math.sin(q * Math.PI) * .75;
            f.strokeStyle = v.color;
            f.lineWidth = 1.1;
            f.lineCap = 'round';
            f.beginPath();
            f.moveTo(p.x, p.y - p.r);
            f.lineTo(p.x, p.y);
            f.stroke();
            f.globalAlpha = 1;
        });
    }

    /** Лёгкий пар поверх рисунка */
    vapor(g, f, dt, v) {
        this.add(3.4, dt, () => {
            const [x, y] = this.source(v);
            return { x, y, vx: rand(-4, 5), vy: rand(-24, -13), a: 0, s: rand(0, 6), l: rand(1.6, 2.6), r: rand(6, 11) };
        });
        this.move(dt, (p, q) => dot(f, v.color, p.x + Math.sin(p.a * 2.4 + p.s) * 5, p.y, p.r * (.6 + q * 1.4), Math.sin(q * Math.PI) * .3));
    }

    steam(g, f, dt, v) {
        this.add(5, dt, () => {
            const k = Math.random() * 3 | 0;
            const [x, y] = [[-58, -150], [118, -56], [118, 62]][k];
            return { x, y, vx: rand(-5, 8), vy: rand(-26, -14), a: 0, l: rand(1.2, 2), r: rand(8, 14) };
        });
        this.move(dt, (p, q) => dot(g, v.color, p.x, p.y, p.r * (.6 + q * 1.3), Math.sin(q * Math.PI) * .4));
    }

    pixel(g, f, dt, v) {
        this.scatter(7, dt, ([x, y]) => ({ x, y, vy: rand(-34, -14), l: rand(.8, 1.6), r: rand(3, 6), c: ['#7DF3FF', '#FF6BE0', '#FFE14D'][Math.random() * 3 | 0] }));
        this.move(dt, (p, q) => {
            const c = p.k ? f : g;
            c.globalAlpha = 1 - q;
            c.fillStyle = p.c;
            c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
            c.globalAlpha = 1;
        });
    }

    jet(g, f, dt, v) {
        this.add(34, dt, () => {
            const k = Math.random() < .5 ? -1 : 1;
            return { x: k * rand(134, 142), y: 26, vx: k * rand(2, 8), vy: rand(40, 85), a: 0, l: rand(.35, .7), r: rand(5, 9) };
        });
        g.globalCompositeOperation = 'lighter';
        this.move(dt, (p, q) => dot(g, v.color, p.x, p.y, p.r * (1 - q * .5), (1 - q) * .8));
        g.globalCompositeOperation = 'source-over';
    }

    crumbs(g, f, dt, v) {
        this.scatter(3, dt, ([x, y]) => ({ x, y, vx: rand(-14, 14), vy: rand(-34, -16), l: rand(1.2, 2), r: 4, c: ['#FF7FA8', '#8FD8FF', '#FFE28A', '#B9F0C0'][Math.random() * 4 | 0] }));
        this.move(dt, (p, q) => {
            p.vy += dt * .035;
            g.save();
            g.translate(p.x, p.y);
            g.rotate(p.s + p.a * p.w * 2);
            g.globalAlpha = Math.min(1, (1 - q) * 3);
            g.lineCap = 'round';
            g.lineWidth = 3;
            g.strokeStyle = p.c;
            g.beginPath();
            g.moveTo(-p.r, 0);
            g.lineTo(p.r, 0);
            g.stroke();
            g.restore();
        });
    }
}
