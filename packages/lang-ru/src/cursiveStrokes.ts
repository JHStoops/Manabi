// Copyright 2011 The Bad Script Project Authors (https://github.com/alexeiva/badscript)
// Licensed under the SIL Open Font License, Version 1.1, https://openfontlicense.org
// Cursive-handwriting stroke data for the Russian alphabet (#645), traced along the middle of the glyph strokes of Bad Script (SIL OFL 1.1).
// Each entry is one letter: its strokes in writing order, each a single SVG centerline path drawn in writing
// direction, in the KanjiVG 109x109 box (y down): capitals y 15..95, lowercase x-height y 54..95, baseline y 95,
// descenders compressed to about y 106, Ё, Й and Я scaled down to fit their marks or width, each letter centered on x 54.5.
// Letters lean right as in propisi; joining strokes to neighbouring letters are left out. Converted by kanjiVgToHanziWriter.
// The comment before each entry gives its stroke order (for review).
export const CURSIVE_STROKES: Readonly<Record<string, readonly string[]>> = {
  // А: left leg from the top down left with a hook; right stem down; crossbar left to right
  'ru:cursive:А': [
    'M78,17 C76.7,21.3 75.8,25.8 74,30 S67.6,43.5 64,50 S54.7,65.8 52,70 S45.9,78.9 43,82 S34.8,88.9 33,90 S29,91.3 27,92',
    'M78,18 C77,22.7 75.4,27.2 75,32 S73.5,62.2 74,70 S77.3,85.3 79,93',
    'M39,70 C46,70 53,69.7 60,70 S74.7,71.3 82,72',
  ],
  // Б: stem down; top bar left to right; bowl from the hook at the bottom left round the baseline and up to the stem
  'ru:cursive:Б': [
    'M49,15 L34,96',
    'M41,18 C47.3,17.3 55,16.3 60,16 S70,15.7 75,16 S85,17.3 90,18',
    'M17,78 C18,81 17.9,84.6 20,87 S26.3,91.8 30,93 S40,95.5 45,95 S56,92.4 60,90 S68.1,83.6 70,80 S72.7,71.8 72,68 S69,60.5 66,58 S58.9,54.6 55,54 S45,54 40,54',
  ],
  // В: stem down; upper bowl from the top hook round into the stem; lower bowl from the stem round to the bottom left hook
  'ru:cursive:В': [
    'M57,16 C51.7,40.7 41.6,87 41,90 S40.3,96 40,99',
    'M50,23 C52,21 53.3,17.8 56,17 S63.1,16.3 66,18 S72.6,24.2 74,28 S75.4,36.3 74,40 S69.2,46.8 66,49 S57.9,52.3 55,53 S49,53.7 46,54',
    'M42,55 C46.7,54.7 51.8,53.5 56,54 S64.7,55.6 68,58 S74.1,64 75,68 S74.9,76.4 73,80 S67.1,87.7 63,90 S52,93.6 48,94 S38.5,93.5 36,93 S31.3,91 29,90',
  ],
  // Г: stem down; top bar left to right
  'ru:cursive:Г': ['M49,16 C45.7,34 40.7,61.6 39,70 S35,86.7 33,95', 'M38,17 L75,16'],
  // Д: bowl from the top left over the right side and round the bottom into the loop; stem down into the loop
  'ru:cursive:Д': [
    'M18,37 C20.3,34 22.1,30.5 25,28 S33.6,22 38,20 S47.2,16.5 52,16 S64.4,14.9 70,17 S81.1,23.2 85,28 S91.7,39.5 93,45 S93.8,56.5 93,62 S90.6,73.5 88,78 S81.5,86.4 77,89 S65.3,92.6 62,93 S54.9,93.6 52,92 S38.2,80 35,78 S27.4,74.1 24,75 S17.6,79.5 17,83 S18.7,91.1 21,93 S27.5,94.7 30,94 S34.7,91 36,89 S37.3,84.3 38,82',
    'M50,15 C47.3,31.7 43.3,58.2 42,65 S37.7,82.6 37,85 S35,89.7 34,92',
  ],
  // Е: one stroke: from the upper right over the top to the middle, then round the bottom to the right
  'ru:cursive:Е': [
    'M76,29 C74.3,26.7 73.2,23.9 71,22 S64.4,16.5 61,16 S53.9,17.1 51,19 S44.9,23.6 44,27 S44.5,34.6 46,38 S51.3,45.3 54,49 C50.3,52 46,55 43,58 S36.7,64.3 35,68 S32.3,76.2 33,80 S36,87.5 39,90 S46.9,94.7 51,95 S59.4,93.9 63,92 S69.9,86.9 72,84 S74.7,77.3 76,74',
  ],
  // Ё: as Е; then two dots, left then right
  'ru:cursive:Ё': [
    'M73.8,32.8 C72.2,30.6 71.1,28 69.1,26.2 S62.9,21.1 59.7,20.6 S53,21.6 50.3,23.4 S44.5,27.7 43.7,30.9 S44.1,38.1 45.5,41.3 S50.6,48.2 53.1,51.7 C49.6,54.5 45.6,57.3 42.7,60.1 S36.8,66.1 35.2,69.6 S32.6,77.3 33.3,80.9 S36.1,87.9 39,90.3 S46.4,94.7 50.3,95 S58.2,93.9 61.6,92.2 S68.1,87.4 70,84.6 S72.6,78.4 73.8,75.2',
    'M53.6,8.3 L54.5,11.1',
    'M68.6,8.8 L69.6,11.4',
  ],
  // Ж: stem down; left arm down into the stem; left leg from the stem down left; right arm down into the stem; right leg from the stem down right
  'ru:cursive:Ж': [
    'M70,17 L52,95',
    'M37,18 C40,24.7 43.2,32.2 46,38 S53.9,53.2 55,55 S57.7,58.3 59,60',
    'M59,60 C52.7,68 43.3,80.7 40,84 S32.4,89.6 28,91 S16.2,92.2 14,92 S10,90 8,89',
    'M100,18 C89.3,29.7 70.4,50.4 68,53 S62.7,57.7 60,60',
    'M66,61 C69,68 73.1,78.7 75,82 S80.6,88.2 83,90 S88.8,93.8 91,94 S95,92 97,91',
  ],
  // З: one stroke: over the top, in to the middle, round the bottom
  'ru:cursive:З': [
    'M58,22 C61,20.3 63.6,17.5 67,17 S74.5,16.7 77,19 S80.7,25.6 80,29 S75.9,36.1 73,39 S64.3,45.7 60,49 C63.3,49 66.9,47.8 70,49 S77.1,52.7 79,56 S82.3,65.2 82,70 S79.7,80.3 77,84 S70.2,90.3 66,92 S56,94.5 52,94 S44.1,91.6 41,89 S34.8,81.1 33,78 S30.3,71.3 29,68',
  ],
  // И: one stroke: left stem down, round the bottom and up the diagonal to the top right, then down the right stem with a hook
  'ru:cursive:И': [
    'M41,17 C38,33 34,55.3 32,65 S27.3,84.3 25,94 C35,83.3 50.3,67.4 55,62 S64.2,51 68,45 S78.7,25.7 84,16 C80.3,24.7 75,36.8 73,42 S69.1,53.4 68,58 S66,67.3 66,72 S67.4,85.2 68,88 S68.5,95 71,96 S76,93.8 78,92 S82,86.7 84,84',
  ],
  // Й: as И; then the breve above, left to right
  'ru:cursive:Й': [
    'M41.6,25.5 C38.9,39.7 35.4,59.6 33.6,68.3 S29.4,85.5 27.3,94.1 C36.2,84.6 49.9,70.4 54.1,65.6 S62.3,55.8 65.6,50.4 S75.1,33.2 79.9,24.6 C76.6,32.3 71.9,43.1 70.1,47.8 S66.6,57.9 65.6,62 S63.9,70.3 63.9,74.5 S65.1,86.3 65.6,88.8 S66.1,95 68.3,95.9 S72.8,94 74.6,92.3 S78.1,87.6 79.9,85.2',
    'M50.5,9.4 C51.4,11.5 51.5,14.2 53.2,15.7 S58.3,18.8 61.2,18.8 S67.8,17.2 70.1,15.7 S73.7,11.5 75.4,9.4',
  ],
  // К: stem down; arm from the top right into the stem; leg from the stem down right with a hook
  'ru:cursive:К': [
    'M47,16 L30,94',
    'M79,17 L41,59',
    'M47,58 C48.7,64 50.1,71.9 52,76 S57.8,84.8 60,87 S65,91.2 68,92 S76.6,92.5 78,92 S79.3,89.3 80,88',
  ],
  // Л: one stroke: from the hook at the bottom left up the diagonal to the top, then down the right stem with a hook
  'ru:cursive:Л': [
    'M34,94 C36,92 38.6,90.4 40,88 S64.8,43.6 68,37 S72.7,23 75,16 C74,22.3 72.7,28.6 72,35 S71.2,48.3 71,55 S70.7,69 71,75 S72.3,87 73,93',
  ],
  // М: one stroke: up the left stem, down to the middle, up to the top right, then down the right stem
  'ru:cursive:М': [
    'M23,94 C24.7,87.7 26.6,81.4 28,75 S36,35.7 40,16 L54,79 L86,17 C86,24.7 86.3,32.3 86,40 S84,76 83,94',
  ],
  // Н: left stem down; right stem down; crossbar left to right
  'ru:cursive:Н': [
    'M44.5,16 C42.8,27.3 41.8,38.8 39.5,50 S31.8,81.3 28,97',
    'M80,16 L67,94',
    'M14.5,71 C16.3,69 17.9,66.7 20,65 S26.5,60.7 30,59 S37.8,54.8 42,54 S75,49.5 80,49 S90,49 95,49',
  ],
  // О: one stroke: from the top, counterclockwise round
  'ru:cursive:О': [
    'M64,27 C61.3,26 58.8,24 56,24 S49.5,25.1 47,27 S40.1,33.8 38,38 S34.2,49.4 33,55 S30.7,66.5 31,72 S33.2,84.9 35,88 S40.5,93.3 44,94 S51.8,93.8 55,92 S62.5,86 65,82 S70.4,70.5 72,65 S74.5,53.3 75,48 S75.7,36 75,32 S71.7,23.1 70,21 S64.9,17.6 63,17 S59,17 57,17',
  ],
  // П: left stem down; right stem down; top bar left to right
  'ru:cursive:П': [
    'M40.5,18 L26,94',
    'M80,19 C77.3,32.7 74.8,48.5 72,60 S65.3,82.7 62,94',
    'M24,17 L85,17',
  ],
  // Р: stem down; bowl from the hook at the top left round back to the stem
  'ru:cursive:Р': [
    'M54,16 C50.7,33.3 46.1,58.8 44,68 S38.7,86 36,95',
    'M43,26 C44.7,24 45.8,21.3 48,20 S54.5,16.7 58,17 S67,18.8 70,22 S74.3,30.7 75,35 S75.5,44.3 74,48 S68.9,54.9 66,57 S59.5,60.8 56,61 S49.4,58.7 46,58 S38.7,57.3 35,57',
  ],
  // С: one stroke: from the top right, counterclockwise round to the bottom right
  'ru:cursive:С': [
    'M75,30 C74,27.3 73.9,24.1 72,22 S65.4,16.5 62,16 S54.9,17 52,19 S44.4,25.7 42,30 S37.6,42.4 36,48 S32.5,60 32,65 S31.8,76.1 33,80 S37.2,87.5 40,90 S46.5,94.7 50,95 S57.7,93.2 60,92 S64,88.7 66,87',
  ],
  // Т: top bar left to right; stem down
  'ru:cursive:Т': [
    'M30,18 L80,17',
    'M54,15 C51.7,30 48.6,51.6 47,60 S42,81.2 41,85 S38.3,92.3 37,96',
  ],
  // У: left arm down, round the bottom and up to the top right; right stem down through the descender, looping left and up to a flick
  'ru:cursive:У': [
    'M54,17 C51,26.3 46,40.8 45,45 S43.6,55 44,58 S46.1,64.6 48,66 S53,67.1 55,66 S66.2,58.1 70,54 S76.8,44.4 79,40 S83.5,28.6 84,26 S83.3,20.7 83,18',
    'M81,18 C79.3,22 76.9,25.8 76,30 S69.3,71.4 68,76 S62.7,85.3 60,88 S53,95.7 50,96 S44.3,93.6 42,91.5 S36.1,84 35,82 S33.7,78 33,76',
  ],
  // Ф: stem down through the descender; oval from the top, counterclockwise
  'ru:cursive:Ф': [
    'M66.5,6.8 C64.9,12.9 63,18.9 61.7,25 S58.7,43 56.9,51.9 S48,92.3 47.3,95 S44.8,99.9 43.5,102.3',
    'M61.7,26.9 C54.7,27.6 47.1,26.6 40.6,28.8 S27.2,34.6 23.3,40.4 S18.1,55.2 18.5,61.4 S21.7,74.3 26.2,78.7 S39,86.4 45.4,87.3 S59.2,86.5 64.6,84.5 S75,79 78.9,74.9 S86.9,65 88.5,59.5 S89.7,46.5 88.5,42.3 S84.4,34.3 80.9,31.7 S71.9,28.5 67.4,26.9',
  ],
  // Х: diagonal from top left down right; diagonal from top right down left
  'ru:cursive:Х': [
    'M44.5,17 C49.7,34 56.9,58.8 60,68 S67.3,86 71,95',
    'M84,16 C75.3,26.7 66.3,37 58,48 S36.7,78 26,93',
  ],
  // Ц: one stroke: left stem down, round the bottom and up to the top right, then down the right stem into the tail
  'ru:cursive:Ц': [
    'M47,17 C46,23 45.4,29.1 44,35 S39.4,49.4 38,55 S35.3,66.7 35,72 S35.1,84.8 36,88 S39.4,95.2 42,96 S47.4,94.1 49,92 S56.3,78.7 60,72 C64,58 69,36 75,18 C69.3,39.3 59,77.8 58,82 S57.3,90.7 57,95 C61,94.2 66.4,92.4 69,92.5 S74.1,94.6 76,96 S79.8,99.5 81,101 S83,104.3 84,106',
  ],
  // Ч: left arm down, curving right into the right stem; right stem down with a hook
  'ru:cursive:Ч': [
    'M45,16 C41.7,26.7 36.1,43.4 35,48 S33.6,59 34,62 S35.9,68.4 38,70 S43.4,71.6 46,71 S52.3,68.2 55,66 S60.3,60.5 62,58 S64.7,52.7 66,50',
    'M74,17 C72.7,21.3 71.1,25.6 70,30 S64.7,54.6 62,65 S56,85.7 53,96',
  ],
  // Ш: one stroke: left stem down and up to the middle top, middle stem down and up to the right top, right stem down with a hook
  'ru:cursive:Ш': [
    'M30,17 C28.3,28 26.3,40 25,50 S22.1,75.9 22,80 S22.9,89.9 24,92 S27.6,96.3 30,96 S36.5,93 38,90 S49.6,60.8 53,50 S58.3,28 61,17 C58,30.7 53.1,52.4 52,58 S50,70 50,75 S51,87.4 52,90 S55.5,95.4 58,96 S63.2,94.8 65,93 S70.2,85.9 72,82 S76.6,70.9 78,65 S84,33 87,17 L70,96',
  ],
  // Щ: as Ш, with the tail from the foot of the last stem curling left underneath
  'ru:cursive:Щ': [
    'M30,19 C25.3,36.7 16.6,69.4 16,72 S15.2,77.3 15.3,80 S16,87.8 17,90 S20.5,94.3 22,95 S25.5,95.6 27,95 S30.6,92.6 32,91 S40.6,79.5 42.5,76.5 S45.6,70 47,67 S50,61.1 51,58 S53.3,49.4 54,45 S56,27.7 57,19 C54.5,32 50.3,53.4 49.5,58 S48.4,67.7 48.3,72 S48.3,82.1 49,85 S51.2,91.4 53,93 S57.9,95 60,95 S64.2,94.1 66,93 S71.2,89.5 73,87 S79,77.3 81,72 S89.5,45.9 91,40 S92.7,28 93.5,22 C93.3,25.3 93.5,28.7 93,32 S91.3,41.4 90,46 S80,78 75,94 C76.7,94 78.4,93.6 80,94 S84.4,95.4 86,97 S90.7,103.7 93,107',
  ],
  // Ъ: one stroke: tick up and bar across, stem down, bowl round back to the stem
  'ru:cursive:Ъ': [
    'M37,40 C36.7,36.7 36,32 36,30 S36.7,26 37,24 C44,26 54.6,29.6 58,30 S66.1,29 68,28 S72,25.1 72,23 S70.1,18.2 68,17 S62.5,15.3 60,16 S55.5,18.9 54,21 S48.6,30 47,35 S41.7,57.7 41,62 S40,70.7 40,75 S39.8,85.2 41,88 S45.8,93.2 48,94 S52.9,94 55,93 S60.9,89.6 63,87 S66.3,81.2 67,78 S67.8,70.5 67,68 S64,63.3 62,62 S57.4,59.7 55,60 S47.4,63.1 46,64 S44,66.7 43,68',
  ],
  // Ы: stem down and round the bowl back to the stem; then bar up to the top right and right stem down with a hook
  'ru:cursive:Ы': [
    'M38,17 C36,28 34.3,39 32,50 S24.3,82.6 24,85 S24.5,90.1 26,92 S30.3,95.7 33,96 S39.2,95.3 42,94 S47.9,90.6 50,88 S53.9,81.6 55,78 S57.3,69.3 57,66 S55,59.2 53,57 S47.3,53.9 45,53 S40.3,51.7 38,51',
    'M62,55 C65.3,54 69.2,53.7 72,52 S77.2,47.8 79,45 S82.8,37.2 84,33 S86,23 87,18 C83.3,32.7 78.1,52.7 76,62 S71.1,87.8 71,90 S71.8,95.5 74,96 S78.2,93.6 80,92 S83.3,88 85,86',
  ],
  // Ь: one stroke: stem down, round the bottom and the bowl back to the stem
  'ru:cursive:Ь': [
    'M57,17 C50.7,39.7 38.5,82.6 38,85 S38.5,90.1 40,92 S44.3,95.7 47,96 S53.2,95.3 56,94 S61.8,90.5 64,88 S68.9,81.2 70,78 S71.7,71.1 71,68 S68.2,61.8 66,60 S60.7,57.3 58,57 S52.1,57 50,58 S46.7,61.3 45,63',
  ],
  // Э: curve from the top left over the top and round to the bottom left; bar left to right
  'ru:cursive:Э': [
    'M53,22 C55.3,20.3 57.5,18.2 60,17 S65.7,14.5 68,15 S72,17.9 73,20 S75.5,27.9 76,32 S76.6,40.7 76,45 S72.1,64.4 71,68 S68,74.9 66,78 S60.4,85.6 58,88 S52.6,93.2 50,94 S44.5,94 42,93 S36.6,90 35,88 S33,83.3 32,81',
    'M44,57 C45.3,55.7 46.3,53.7 48,53 S53.4,51.3 56,52 S60.8,55.7 63,57 S67.6,60.2 70,60 S74,57.3 76,56',
  ],
  // Ю: stem down; bar left to right; ring from the top right, counterclockwise
  'ru:cursive:Ю': [
    'M38.7,16 C35.8,27.3 32.4,38.6 30,50 S24.7,79.3 22,94',
    'M30,54 C33.3,53.7 37.6,53.4 40,53 S44.7,51.7 47,51',
    'M82,20 C80,18.3 78.6,15.5 76,15 S68.9,15.2 66,17 S59.5,23.3 57,27 S51.3,37.1 49,42 S44.1,52.1 43,57 S41.3,67 42,72 S45.2,83.9 47,87 S52.2,92.9 55,94 S61.2,95 64,94 S71.4,90.1 74,87 S80.3,77.4 82,72 S88.6,42 89,38 S87.9,28 87,26 S83.7,23.3 82,22',
  ],
  // Я: right stem down; bowl from the top of the stem left, round and back to the stem; leg from the stem down left with a long curl
  'ru:cursive:Я': [
    'M98.4,38 L84.1,94.2',
    'M97.7,36.5 C95.1,35.7 92.7,34 90.1,34.2 S84.7,36 82.6,38 S78.6,43.2 77.4,46.2 S75.1,53.4 75.1,56 S76.3,61.6 77.4,63.5 S80.1,67.1 81.9,68 S85.9,69.1 87.9,68.7 S91.9,66.7 93.9,65.7',
    'M93.9,65.7 C90.9,67.2 87.4,68 84.9,70.2 S64,92.2 58.6,96.1 S43,101.8 39.9,102.7 S33.4,104.4 30.1,104.6 S23,104.6 19.6,103.9 S11.1,100.9 6.8,99.4',
  ],
  // а: bowl from the top right, counterclockwise; stem down with a hook
  'ru:cursive:а': [
    'M67,56 C65.3,55.7 63.6,54.5 62,55 S57,58 55,60 S49.3,66.4 47,70 S42.1,79.1 41,82 S38.7,89.1 39,91 S41.1,95 43,95 S48.1,92.9 50,91 S55,84.6 57,81 S63.7,67 67,60',
    'M68,58 C66.3,67 63.3,82.7 63,85 S62.4,90.2 63,92 S65.7,94.7 67,96',
  ],
  // б: one stroke: hook from the top right, down the left side, round the bowl
  'ru:cursive:б': [
    'M78,19 C75.3,19.3 72.7,20.3 70,20 S64.8,17 62,17 S55.1,17.7 53,20 S49.5,26.6 50,30 S57.2,50.1 58,53 S59,59 59,62 S58.7,68.7 58,72 S55.2,82.4 54,85 S51.3,90.3 49,92 S43.5,95 41,95 S35.4,94.1 34,92 S32.2,85.3 32,82 S32.2,75.2 33,72 S35.3,64.3 37,62 S41.8,57.8 44,57 S49.1,56.5 51,57 S54.3,59 56,60',
  ],
  // в: one stroke: up the left to the top loop, down into the middle, then round the bowl
  'ru:cursive:в': [
    'M41,72 C43.7,62 47.3,47.8 49,42 S53.3,28.4 55,25 S60,16.8 62,16 S66.6,17.9 67,20 S66.3,28.8 65,33 S61.4,42.2 59,46 S53,52.7 50,56 C51.7,55.3 53.2,54.1 55,54 S60.9,53.3 63,55 S66,60.2 66,63 S64.5,72.1 63,76 S59,84.1 57,87 S52.3,94.3 50,95 S45.3,93 44,91 S42.3,85.6 42,83 S42,77.7 42,75',
  ],
  // г: one stroke: hook at the top, down the stem and out to the right at the bottom
  'ru:cursive:г': [
    'M47,59 C48.7,57 50.2,54 52,53 S56.5,51.7 58,53 S60.4,57.6 60,60 S56.9,66.8 55,70 S44.9,84.7 44,87 S44.6,92.6 46,94 S50,95.3 52,95 S56.1,93.2 58,92 S62,88.7 64,87',
  ],
  // д: bowl from the top, counterclockwise; stem down through the descender, looping left and up to a flick
  'ru:cursive:д': [
    'M66,54 C63.3,54 60.5,53.2 58,54 S52.9,56.8 51,59 S47.3,64.8 46,68 S43.5,75 43,78 S42.4,84.7 43,87 S45.6,92.1 47,93 S50.5,93.6 52,93 S55.8,90.2 57,89 S59,86.3 60,85',
    'M69,56 C67.3,61.3 65.3,66.6 64,72 S59.4,94.8 59,96.6 S58,100.6 57,101.9 S54.5,104 53,104.5 S48,105.8 46,105.8 S40.8,105.1 40,104.8 S38,104.1 38,103.2 S39.1,101.3 40,100.9 S50.6,97.4 54,96 S61.5,92.5 64,91 S68.7,87.7 71,86',
  ],
  // е: one stroke: bar left to right, then counterclockwise round up, over and down to the bottom right
  'ru:cursive:е': [
    'M47,77 C50,75.7 53.5,74.4 56,73 S61.3,70.3 63,68 S66,62.2 66,60 S64.3,55 63,54 S59.4,53.1 58,54 S54.4,57.8 53,60 S49.3,66.5 48,70 S45.4,79 45,82 S44.2,89 45,91 S48.1,94.3 50,95 S54.1,95.6 56,95 S60,92.3 62,91',
  ],
  // ё: as е; then two dots, left then right
  'ru:cursive:ё': [
    'M44,77 C47,75.7 50.5,74.4 53,73 S58.3,70.3 60,68 S63,62.2 63,60 S61.3,55 60,54 S56.4,53.1 55,54 S51.4,57.8 50,60 S46.3,66.5 45,70 S42.4,79 42,82 S41.2,89 42,91 S45.1,94.3 47,95 S51.1,95.6 53,95 S57,92.3 59,91',
    'M50,46 L53,42',
    'M63,46 L66,42',
  ],
  // ж: stem down; left arm down into the stem; left leg from the stem down left; right arm down into the stem; right leg from the stem down right
  'ru:cursive:ж': [
    'M60,54 L53,95',
    'M36,59 C37.3,57.7 38.2,55.5 40,55 S45.5,54.2 47,56 S52.5,69.1 53,70 S55,70.7 56,71',
    'M56,72 C53.3,73.3 50.1,73.8 48,76 S39.3,89.3 38,91 S34.7,94.8 33,95 S30,93.3 29,92 S27.7,88.7 27,87',
    'M81,60 C80,58.3 79.9,55.6 78,55 S73.1,55.8 71,57 S66.2,60.8 64,63 S60,67.7 58,70',
    'M58,72 C60,77.3 62.8,85.7 64,88 S67.6,93 69,94 S72.4,95.5 74,95 S78,92.1 79,91 S80.3,88.3 81,87',
  ],
  // з: top curve from the left over the top to the middle; lower curve round and down through the descender loop to a flick
  'ru:cursive:з': [
    'M46,61 C47.7,59.7 49.1,57.9 51,57 S56.9,55 59,55 S63.8,55.2 65,57 S65.6,61.8 65,64 S62.7,68.9 61,71 S56.5,75.3 54,77 S48.7,79.7 46,81',
    'M51,80 C53,79.3 55,77.4 57,78 S61.3,80.7 62,83 S62,88.9 61,91 S58.1,94.7 56,95.7 S44.8,98.7 43,99.3 S38.5,101.2 38,101.9 S38.3,103.8 39,104.2 S43,105.4 45,105.5 S50.5,105.5 52,105.2 S54.8,104.1 56,103.2 S59,100.9 60,99.3 S61.4,94.1 63,92 S68.3,87.3 71,85',
  ],
  // и: one stroke: left stem down, round the bottom and up to the top right, then down the right stem
  'ru:cursive:и': [
    'M47,55 C45,61.7 41.9,71.4 41,75 S38.9,83.5 39,86 S40.5,91.5 42,93 S46,95.7 48,95 S52.4,91.3 54,89 S59,80.5 61,76 S66.3,62 69,55 C68.3,59 67.9,63.1 67,67 S61.4,87 61,89 S61.4,94.2 62,95 S63.3,93.7 64,93',
  ],
  // й: as и; then the breve above, left to right
  'ru:cursive:й': [
    'M43.5,55 C41.5,61.7 38.4,71.4 37.5,75 S35.4,83.5 35.5,86 S37,91.5 38.5,93 S42.5,95.7 44.5,95 S48.9,91.3 50.5,89 S55.5,80.5 57.5,76 S62.8,62 65.5,55 C64.8,59 64.4,63.1 63.5,67 S57.9,87 57.5,89 S57.9,94.2 58.5,95 S59.8,93.7 60.5,93',
    'M46.5,35 C46.7,37 46.1,39.2 47,41 S49.8,45.2 52,46 S57.4,46.7 60,46 S64.9,43.7 67,42 S71,37.3 73,35',
  ],
  // к: stem down; arm from the top right into the stem; leg from the stem down right
  'ru:cursive:к': [
    'M47,55 L40,94',
    'M69,59 C67.7,57.7 66.9,55.2 65,55 S60.7,56.5 59,58 S51.7,66 48,70',
    'M48,70 C49.7,75.7 52,84.6 53,87 S56.6,91.9 58,93 S61.5,95 63,95 S66,94.1 67,93 S68.3,89.7 69,88',
  ],
  // л: one stroke: from the hook at the bottom left up to the top, then down the right stem with a hook
  'ru:cursive:л': [
    'M36,88 C36.7,89.8 36.9,92.3 38,93.5 S40.9,95.2 42.5,95 S46,93.6 47.5,92.5 S51.4,89 53,87 S56.5,81.8 58,79 S61,72.9 62,70 S63.2,63.2 64,61 S66.3,57 67.5,55 C65.7,65 62.3,82.7 62,85 S62.5,90.7 63,92 S64.6,95.3 66,95 S70.7,91.7 73,90',
  ],
  // м: one stroke: up the left stem, down to the middle, up to the top right, then down the right stem
  'ru:cursive:м': ['M34,93 L49.5,55 C50.3,61.7 51.7,73.5 52,75 S53.3,77.7 54,79 L74,55 L66,94'],
  // н: left stem down; right stem down; crossbar left to right
  'ru:cursive:н': [
    'M47,55 L39.5,94',
    'M69,55 C67,64 63.8,78.9 63,82 S60.1,89.5 60,91 S60.6,94.5 62,95 S64.7,93.7 66,93',
    'M45,76 C46.7,77 48.1,78.8 50,79 S54.9,78.3 57,77 S63,71.7 66,69',
  ],
  // о: one stroke: from the top, counterclockwise round
  'ru:cursive:о': [
    'M61,55 C58.7,56 55.9,56.4 54,58 S49.5,63 48,66 S44.6,74.7 44,78 S43.4,85.7 44,88 S46.6,93.1 48,94 S51.5,94.7 53,94 S56.6,90.9 58,89 S61.7,83.2 63,80 S65.6,72 66,69 S66.3,61.8 66,60 S64.7,55.7 64,55 S62,55 61,55',
  ],
  // п: one stroke: stem down, then up the diagonal and over the top to the right stem down
  'ru:cursive:п': [
    'M49,55 L41.5,93 C48.3,81 61.2,58.3 62,57 S64.7,54.3 66,55 S67.9,58.2 68,60 S67.6,66.7 67,70 S63.7,86.7 62,95',
  ],
  // р: stem down through the descender; bowl from the stem, clockwise round back to the stem
  'ru:cursive:р': [
    'M53,54 C50.7,67.8 47.2,91.2 46,95.3 S40.7,102.1 38,105.5',
    'M52,66 C53.3,64 54.4,61.8 56,60 S60.2,55.9 62,55 S66.4,53.5 68,54 S70.7,56.4 71,58 S71.5,64.7 71,68 S69.3,76.5 68,80 S64.8,87.8 63,90 S57.6,94.5 56,95 S52.3,94.6 51,94 S49,92 48,91',
  ],
  // с: one stroke: from the top right, counterclockwise round to the bottom right
  'ru:cursive:с': [
    'M66,60 C65,58.3 64.4,56 63,55 S59.6,53.6 58,54 S53.6,56.2 52,58 S48.2,63.8 47,67 S44.5,75.7 44,79 S43.5,86.9 44,89 S46.2,93.1 48,94 S52.4,94.5 54,94 S57.2,91.8 58,91 S59.3,89 60,88',
  ],
  // т: top bar left to right; stem down
  'ru:cursive:т': [
    'M38.7,56 C41.8,55.3 44.9,54.4 48,54 S54.7,53.4 58,53.5 S66.7,54.5 71,55',
    'M57,60 C56,60.7 54.4,60.9 54,62 S50,80.2 49,84 S46.3,91.3 45,95',
  ],
  // у: left arm down, round the bottom and up to the top right; right stem down through the descender, looping left and up to a flick
  'ru:cursive:у': [
    'M50.6,55 C48.6,62.7 45.3,74.7 44.6,78 S43.5,85.9 44,88 S46.5,92.2 48,93 S51.5,93.7 53,93 S57.5,90.1 59,88 S62.8,81.5 64,78 S68,62.7 70,55',
    'M70,55 C67.3,68.4 62.3,94.1 62,95.3 S60.8,97.6 60,98.6 S57.5,102 56,103.1 S52.6,104.6 51,105 S47.7,105.7 46,105.7 S40.8,104.9 40,104.7 S38,103.9 38,103.1 S39.2,101.6 40,101.1 S43.3,99.7 45,99.2 S54,97.7 58,95.6 S66.7,89.2 71,86',
  ],
  // ф: stem down through the ascender and descender; oval from the top, counterclockwise
  'ru:cursive:ф': [
    'M63,26 C58,49.5 48.8,93.4 48,96.6 S44.4,102.3 42.6,105.1',
    'M51,55 C48,55.7 44.5,55.3 42,57 S36.4,62.5 35,66 S32.8,76.2 33,80 S34.8,89.1 36,91 S39.8,94 42,94 S45.8,90.8 48,91 S58,95 60,95.3 S64.5,95.4 66,94 S70.4,87.5 72,84 S75.5,76 76,72 S76,62.6 75,60 S71.2,54.8 69,54 S64,53.8 62,55 S57.3,59.7 55,62',
  ],
  // х: diagonal from top left down right; diagonal from top right down left
  'ru:cursive:х': [
    'M48.5,53 C50.2,58.7 51.4,64.5 53.5,70 S60.5,85.3 64,93',
    'M68,55 C64,60.3 59.8,65.5 56,71 S46,86.3 41,94',
  ],
  // ц: one stroke: left stem down, round the bottom and up to the top right, then down the right stem into the tail
  'ru:cursive:ц': [
    'M46.6,55.6 C44.4,65.1 40.4,81.4 40,84 S39.6,90.2 40.6,92 S43.9,95.2 46,95 S50.4,92.8 52,91 S57.1,83.5 59,80 S62.6,72.8 64,69 S66.7,60.1 68,55.6 C66,65.1 62.9,80.5 62,84 S59.3,90.7 58,94 L71,84 C71.3,88.7 72.5,95.8 72,98.1 S69,101.8 67,103.1 S62,105.9 60,106.2 S55.8,105.9 54,105 S49.3,101.2 47,99.4',
  ],
  // ч: left arm down; bar from the top of the arm to the top right, then the right stem down with a hook
  'ru:cursive:ч': [
    'M47.5,55 C46,54.5 44.7,57 44,58 S42.1,62 42,64 S42.3,68 42.5,70',
    'M47.5,55 C49,56 51.6,60.2 53,61 S56.5,61.7 58,61 S62.7,57 65,55 L66,56 C62.3,61.7 57.1,68 55,73 S52.1,87.5 52,89 S52.2,92.3 53,93.5 S55.2,96 56.7,96 S59.9,94.8 61,93.5 S64.8,87.2 66.7,84',
  ],
  // ш: one stroke: left stem down and up to the middle top, middle stem down and up to the right top, right stem down with a hook
  'ru:cursive:ш': [
    'M38.7,54.3 C37.8,60.9 36.8,69.9 36,74 S32.8,84 32.3,86 S31.5,90.7 31.8,92 S33.1,94.7 34.3,95 S36.7,94.3 37.7,93.5 S40.8,90.8 41.8,89 S49.9,72.1 51.8,67.7 S55.1,58.8 56.8,54.3 C54.3,65.4 49.6,85.7 49.3,87.7 S50.3,92.5 51,93.5 S53.1,95.1 54.3,95 S57.4,93.8 58.5,92.7 S62.3,88.5 63.5,86 S71.8,65.3 76,55 C73.2,64.7 68.4,81.9 67.7,84 S65.3,88.9 65,90 S64.3,92.5 65,93.5 S67.2,95 68.5,95 S71.6,94.2 72.5,93.5 S73.5,91.5 74,90.5',
  ],
  // щ: as ш, with the tail from the foot of the last stem curling left underneath
  'ru:cursive:щ': [
    'M39,54.6 C36.5,63.1 32.2,77.1 31.6,80 S31,87.1 31.6,89 S34.2,92.6 36,93 S39.7,92.3 41,91 S44.8,85.9 46,83 S53.1,63.7 56.6,54 C54.7,62.3 51.5,75.7 51,79 S50.7,87.5 51,89 S52.5,92.2 54,92.6 S57.6,92.1 59,91 S62.8,87.3 64,85 S73.3,64.3 78,54 C76.7,58 75.1,61.9 74,66 S68.3,88.7 68,90 S68,92.7 68,94 C71,95 76,96.4 77,97 S78.3,99.2 78,100.3 S76.3,103 75,103.6 S70.4,105.2 68,105.3 S56.7,104.4 51,104',
  ],
  // ъ: one stroke: tick up and bar across, stem down, bowl round back to the stem
  'ru:cursive:ъ': [
    'M39,68 C41,63.7 43.8,56.2 45,55 S47.5,57.3 49,58 S52.3,59.2 54,59 S57.7,58.3 59,57 S60.3,53.7 61,52 C57.7,61.7 51.7,78.7 51,81 S49.7,86.1 50,88 S51.6,91.8 53,93 S56.2,95.2 58,95 S62.4,93.6 64,92 S67,87.2 68,85 S70.2,80.4 70,78 S68.2,72.5 67,71 S63.8,68.2 62,68 S58.3,68.8 57,70 S54.3,74 53,76',
  ],
  // ы: stem down and round the bowl back to the stem; then bar up to the top right and right stem down with a hook
  'ru:cursive:ы': [
    'M41,54 C40.3,55 39.3,55.8 39,57 S32.4,83 32,85 S32.1,89.4 32.7,91 S34.4,94.4 36,95 S39.6,95 41,94 S44.8,90.3 46,88 S50.7,76 51,75 S50.6,72.9 50,72 S48.3,69.1 47,69 S45,70.7 44,71.5',
    'M47,70 C48.3,70.8 49.5,72.1 51,72.5 S56.2,73.3 58,73 S61.6,71.7 63,70.5 S70.6,62.8 72,61 S74,57 75,55 C73,58.7 70.2,62 69,66 S64.2,89.5 64,91 S65,94 66,95 S68.7,97.2 70,96.5 S74.7,91.5 77,89',
  ],
  // ь: one stroke: stem down, round the bottom and the bowl back to the stem
  'ru:cursive:ь': [
    'M52,54 C50,61.7 46.7,73.4 46,77 S45,86.3 45,88 S45.1,91.8 46,93 S48.5,94.8 50,95 S53.5,94.8 55,94 S58.7,91.7 60,90 S62.3,85.5 63,83 S64,77 64,75 S63.4,70.2 62.8,69 S60.5,66.7 59.5,66.5 S57.5,67.2 56.8,68 S52.5,73.8 50.3,76.7',
  ],
  // э: curve from the top left over the top and round to the bottom left; bar left to right
  'ru:cursive:э': [
    'M48,65 C51.2,62 56.2,56.9 57.5,56 S60.7,54.8 62,55 S64.8,55.9 65.5,57 S67,60.9 67,63 S65.6,75.9 65,79 S63.2,85.8 62,88 S58.8,92.2 57,93.5 S53.1,95.9 51,96 S46.4,94.9 45,94 S42.6,91.2 42,90 S41.5,87.3 41.3,86',
    'M45,78 C46.7,76.7 48.4,74.5 50,74 S53.5,74.2 55,75 S57.5,77.8 59,78.5 S62.5,79.6 64,79.3 S66.3,77.4 67.5,76.5',
  ],
  // ю: stem down; bar left to right; ring from the top right, counterclockwise
  'ru:cursive:ю': [
    'M42.7,54 C41,64 38.5,80.2 37.7,84 S35.2,91.3 34,95',
    'M40,72.7 L52,72',
    'M72,55 C70,55.3 67.9,55.2 66,56 S61.6,58.2 60,60 S57,64.5 56,67 S53.6,74.4 53,77 S51.8,82.6 52,85 S53.2,90.7 54,92 S56.4,94.4 58,94.5 S61.6,93.8 63,92.7 S67.1,88.5 68.5,86 S71.6,79.3 72.5,76 S74.1,68.7 74.3,66 S74.4,59.5 74,58 S72,55.7 71,54.5',
  ],
  // я: right stem down; bowl from the top of the stem left, round and back to the stem; leg from the stem down left
  'ru:cursive:я': [
    'M71,57 C69,64.3 66.1,74.2 65,79 S63.5,88.7 62.7,93.5',
    'M71,58 C70.2,57 69.8,55.7 68.7,55 S65.4,53.1 63.7,53.5 S58.9,56.3 57,58 S53.2,61.7 52,64 S50,70.5 50,72 S50.5,75.8 52,76 S57.4,74.6 60,73.5 S65.2,70.5 67.8,69',
    'M65,71 C59,77.9 48.4,90.4 47,91.8 S43.3,94.6 42,95 S38.6,95.2 38,95 S37.3,94 37,93.5',
  ],
};
