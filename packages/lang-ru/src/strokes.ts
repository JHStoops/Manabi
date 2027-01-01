// Copyright (c) 2004-2025 SIL Global  (https://www.sil.org/)
// Licensed under the SIL Open Font License, Version 1.1, https://openfontlicense.org
// Print-handwriting stroke data for the Russian alphabet (#645), traced along the middle of the glyph strokes of SIL Andika (SIL OFL 1.1).
// Each entry is one letter: its strokes in writing order, each a single SVG centerline path drawn in writing
// direction, in the KanjiVG 109x109 box (y down): capitals y 15..95, lowercase x-height y 39..95,
// descenders compressed to about y 107, Ё and Й squashed to fit their marks, each letter centered on x 54.5. Converted by kanjiVgToHanziWriter.
// The comment before each entry gives its stroke order (for review).
export const PRINT_STROKES: Readonly<Record<string, readonly string[]>> = {
  // А: left diagonal down; right diagonal down; crossbar left to right
  'ru:letter:А': ['M52,18.6 L27.6,91.8', 'M56.8,18.5 L81.5,91.8', 'M33.1,70.2 L75.9,70.2'],
  // Б: stem down; top bar left to right; bowl from the stem round to the baseline
  'ru:letter:Б': [
    'M33.8,20.1 L33.8,91.3',
    'M32.1,20.7 L72.3,20.8',
    'M32.3,55.9 C35.3,55.4 44.2,52.9 50.2,53 C56.3,53.2 64.3,53.7 68.6,56.9 C72.8,60.1 76.2,66.9 75.9,72 C75.6,77.1 71.3,84.4 66.8,87.6 C62.4,90.8 55.2,90.8 49.4,91.3 C43.6,91.9 35,91.1 32.1,91',
  ],
  // В: stem down; upper bowl from the top round into the stem; lower bowl from the stem round to the baseline
  'ru:letter:В': [
    'M32.2,19.8 L32.2,91.3',
    'M30.5,20.2 C33.5,20.1 42.8,19.6 48.6,19.9 C54.4,20.3 61.2,19.4 65.3,22.2 C69.5,25.1 73.7,32.4 73.4,37.2 C73.2,42 68.1,48.3 63.8,50.9 C59.5,53.6 53.1,52.8 47.6,53.1 C42.1,53.5 33.7,53.1 31,53.1',
    'M31,53.1 C34.3,53.1 44.6,52.4 50.8,53.1 C57,53.8 63.9,54 68.3,57.3 C72.8,60.5 77.6,67.6 77.6,72.7 C77.6,77.8 72.8,84.9 68.2,88 C63.5,91.1 56,90.8 49.7,91.3 C43.5,91.8 33.7,91.1 30.5,91',
  ],
  // Г: stem down; top bar left to right
  'ru:letter:Г': ['M37.2,20.1 L37.2,91.3', 'M35.5,20.7 L74.1,20.8'],
  // Д: left leg down; top bar left to right; right stem down; base left to right with a foot down at each end
  'ru:letter:Д': [
    'M52.2,19.8 C51.4,23 49,32.5 47.4,38.7 C45.8,45 44.6,51.5 42.6,57.6 C40.7,63.7 38.3,69.7 35.8,75.4 C33.4,81.1 29.3,89 28,91.7',
    'M46.5,21.6 L78.9,20.1',
    'M77.5,20.1 L77.5,91.3',
    'M20.4,102.8 L23,90.8 L85.9,90.1 L88.6,102.8',
  ],
  // Е: stem down; top bar; middle bar; bottom bar, each left to right
  'ru:letter:Е': [
    'M36.7,20.1 L36.7,91.2',
    'M35,20.7 L72.7,20.7',
    'M35.3,53.7 L68.8,53.7',
    'M35,90.5 L74.5,90.5',
  ],
  // Ё: as Е; then two dots, left then right
  'ru:letter:Ё': [
    'M36.7,31.1 L36.7,91.3',
    'M35,31.2 L72.7,31.2',
    'M35.3,59.6 L68.8,59.6',
    'M35,91.1 L74.5,91.2',
    'M43.2,11.3 L43.2,14.3',
    'M65.8,11.3 L65.8,14.3',
  ],
  // Ж: stem down; left upper arm down into the stem; left leg from the stem down left; right upper arm down into the stem; right leg from the stem down right
  'ru:letter:Ж': [
    'M54.5,20 L54.5,91.2',
    'M19.4,17 L40.8,64',
    'M44.1,47 L9.6,86.4',
    'M89.6,17 L68.2,64',
    'M64.8,46.9 L99.6,86.1',
  ],
  // З: one stroke: over the top, in to the middle, round the bottom
  'ru:letter:З': [
    'M31.7,26.1 C33.9,25.1 39.4,21 44.7,20.2 C50,19.4 58.3,18.9 63.3,21.3 C68.3,23.6 74.7,30 74.9,34.6 C75.1,39.2 68.8,45.9 64.4,49 C60,52 51.1,52.1 48.5,52.8 C51.2,53.2 60.2,52.9 64.9,55.5 C69.7,58.1 75.9,63.3 77,68.2 C78.1,73.1 75.1,81 71.5,84.8 C68,88.7 61.5,90.5 55.9,91.4 C50.3,92.3 42.2,91.4 37.8,90 C33.5,88.7 31.1,84.4 29.7,83.3',
  ],
  // И: left stem down; right stem down; diagonal from top right down to bottom left
  'ru:letter:И': ['M28.8,20.1 L28.8,91.4', 'M80.3,19.9 L80.2,91.3', 'M80.5,19.6 L28.5,91.8'],
  // Й: as И; then the breve above, left to right
  'ru:letter:Й': [
    'M28.8,31.1 L28.7,91.5',
    'M80.3,30.9 L80.2,91.3',
    'M80.4,30.3 L28.5,92.3',
    'M38.9,6.9 C41.4,8.4 48.9,15.8 53.8,15.8 C58.8,15.7 66.2,8.3 68.7,6.9',
  ],
  // К: stem down; upper arm from top right into the stem; leg from the stem down right
  'ru:letter:К': ['M31.9,20 L31.9,91.2', 'M76.3,17.4 L45.3,65.4', 'M52.9,46.6 L78.6,89.6'],
  // Л: left leg down from the top, curving left; top bar left to right and right stem down
  'ru:letter:Л': [
    'M61.3,19.7 C59.6,21.5 52.9,25.7 50.8,30.4 C48.8,35.1 50,41.8 49.1,47.7 C48.2,53.7 47.3,60.4 45.4,66.1 C43.6,71.8 41.7,77.9 38.1,82 C34.4,86.1 26,89.1 23.6,90.5',
    'M67,20.7 L83.2,20.7 L83.2,91.3',
  ],
  // М: left stem down; V down to the middle and up to the top right; right stem down
  'ru:letter:М': [
    'M21.8,20.2 L20.3,91.3',
    'M26.3,17.7 L54.1,75.2 L82.9,18',
    'M86.8,20.1 L88.7,91.3',
  ],
  // Н: left stem down; right stem down; crossbar left to right
  'ru:letter:Н': ['M29.7,20.1 L29.7,91.2', 'M79.3,20.1 L79.3,91.2', 'M28.3,54.4 L80.7,54.4'],
  // О: one stroke: from the top, counterclockwise round
  'ru:letter:О': [
    'M54.6,19.7 C51.7,20.8 42,22.5 37.6,26.4 C33.1,30.2 29.7,37.1 27.8,42.8 C26,48.5 25.6,54.5 26.3,60.5 C27,66.5 28.8,73.9 32,78.8 C35.2,83.7 40.2,88.3 45.6,90.1 C51,91.9 59.3,91.6 64.6,89.5 C69.9,87.5 74.5,82.9 77.5,77.8 C80.5,72.8 82.1,65.3 82.7,59.3 C83.3,53.3 83.1,47.2 81.1,41.6 C79.1,36 75.3,29.1 70.9,25.5 C66.4,21.8 57.2,20.6 54.5,19.6',
  ],
  // П: left stem down; top bar left to right and right stem down
  'ru:letter:П': ['M30.3,20.1 L30.3,91.2', 'M28.6,20.7 L78.7,20.7 L78.7,91.2'],
  // Р: stem down; bowl from the top of the stem round back to the stem
  'ru:letter:Р': [
    'M34.4,20.1 L34.7,91.2',
    'M33,20.3 C36,20.3 45.2,19.3 51.1,20.1 C56.9,20.9 64.3,21.3 68.3,24.8 C72.3,28.4 75.1,36.1 75.1,41.3 C75.1,46.5 72.1,52.9 68.1,56.1 C64.1,59.4 57,60.2 51.1,60.9 C45.3,61.6 36.3,60.5 33.3,60.4',
  ],
  // С: one stroke: from the top right, counterclockwise round to the bottom right
  'ru:letter:С': [
    'M80.2,28.6 C78.5,27.3 75,22.4 70.3,21 C65.6,19.7 57.4,19.2 51.9,20.6 C46.5,22.1 41.2,25.4 37.6,29.6 C33.9,33.8 31.3,40.1 30.1,45.9 C28.8,51.6 28.7,58.4 29.8,64.3 C31,70.2 33.1,76.7 36.7,81.2 C40.4,85.6 46.6,89.2 51.9,90.8 C57.3,92.3 64,92 68.9,90.4 C73.9,88.8 79.5,82.8 81.6,81.3',
  ],
  // Т: top bar left to right; stem down
  'ru:letter:Т': ['M27.1,20.7 L81.9,20.7', 'M54.2,20.1 L54.3,91.2'],
  // У: left arm down right into the stem; right arm down left with a hook to the left at the bottom
  'ru:letter:У': [
    'M32.9,19.5 L54.1,67.1',
    'M80.5,19.7 C79.1,22.5 74.9,31.1 72.2,36.6 C69.5,42.2 67,47.5 64.3,52.9 C61.7,58.4 59,64 56.4,69.2 C53.8,74.5 52.3,80.9 48.7,84.7 C45.1,88.4 37.2,90.6 34.8,91.7',
  ],
  // Ф: stem down; oval from the top, counterclockwise
  'ru:letter:Ф': [
    'M54.5,14.7 L54.5,92.3',
    'M54.5,25.5 C51.2,26.5 39.8,28.1 34.8,31.7 C29.8,35.3 25.4,41.3 24.4,47 C23.4,52.8 25.3,61 28.8,65.9 C32.2,70.9 39,75 45.1,76.7 C51.2,78.4 59.2,78.3 65.2,76.3 C71.1,74.4 77.8,70.1 80.9,65 C84.1,59.9 85.6,51.6 84.3,45.9 C83,40.2 78.2,34.4 73.2,31 C68.2,27.6 57.6,26.4 54.5,25.5',
  ],
  // Х: diagonal from top left down right; diagonal from top right down left
  'ru:letter:Х': ['M31.3,16.1 L79.3,93.1', 'M78.4,16.7 L28.8,92.6'],
  // Ц: left stem down; right stem down; base left to right with the tail down at the right
  'ru:letter:Ц': [
    'M25.6,20.1 L25.6,91.3',
    'M74.2,20.1 L74.2,91.3',
    'M24.1,91 L82.6,89.7 L85.3,102.8',
  ],
  // Ч: left arm down, curving right into the right stem; right stem down
  'ru:letter:Ч': [
    'M32.5,20.1 C32.5,23.5 31.2,34.4 32.6,40.5 C34.1,46.6 36.6,53.6 41.1,56.7 C45.7,59.7 53.9,59.5 60.1,58.7 C66.2,57.9 75,53 78,51.9',
    'M76,20.1 L76.1,91.3',
  ],
  // Ш: left, middle and right stems down; base left to right
  'ru:letter:Ш': [
    'M17.3,20.1 L17.3,91.2',
    'M54.5,20.1 L54.5,91.2',
    'M91.7,20.1 L91.7,91.2',
    'M15.7,90.5 L93.3,90.5',
  ],
  // Щ: left, middle and right stems down; base left to right with the tail down at the right
  'ru:letter:Щ': [
    'M12.8,20.1 L12.8,91.3',
    'M49.9,20.1 L49.9,91.3',
    'M87.1,20.1 L87.1,91.3',
    'M11.1,90.1 L95.8,90.5 L98.3,102.8',
  ],
  // Ъ: bar left to right and stem down; bowl from the stem round back to the baseline
  'ru:letter:Ъ': [
    'M21.5,20.7 L45.5,20.7 L45.2,91.3',
    'M44.1,53.1 C47,53.1 56,52.4 61.9,53.1 C67.8,53.9 75.5,54.3 79.5,57.5 C83.6,60.8 86.3,67.7 86,72.7 C85.7,77.6 81.9,84.1 77.7,87.2 C73.5,90.3 66.6,90.6 60.9,91.3 C55.3,91.9 46.7,91.1 43.8,91',
  ],
  // Ы: stem down; bowl from the stem round back to the baseline; right stem down
  'ru:letter:Ы': [
    'M25.4,20.1 L25.3,91.3',
    'M24.1,53.1 C27.2,53.1 36.9,52.5 42.7,53.1 C48.5,53.8 54.9,53.9 58.7,57.1 C62.6,60.4 66.1,67.5 65.8,72.5 C65.6,77.6 61.3,84.4 57.1,87.5 C52.9,90.6 46.2,90.7 40.6,91.3 C35,91.9 26.4,91.1 23.6,91',
    'M83.8,20.1 L83.7,91.3',
  ],
  // Ь: stem down; bowl from the stem round back to the baseline
  'ru:letter:Ь': [
    'M34.6,20.1 L34.3,91.3',
    'M33.1,53.1 C36.1,53.1 45,52.4 50.9,53.1 C56.9,53.9 64.6,54.3 68.6,57.6 C72.6,60.9 75.4,67.8 75.1,72.7 C74.8,77.6 70.9,84.1 66.8,87.2 C62.6,90.3 55.6,90.6 50,91.3 C44.4,91.9 35.7,91.1 32.9,91',
  ],
  // Э: curve from the top left over the top and round to the bottom left; bar left to right
  'ru:letter:Э': [
    'M27.8,27.7 C29.6,26.5 33.9,21.9 38.6,20.7 C43.4,19.5 50.7,19 56.2,20.6 C61.7,22.2 67.7,25.9 71.6,30.3 C75.4,34.7 78.3,41.2 79.4,46.8 C80.5,52.5 79.7,58.6 78.2,64.2 C76.8,69.8 74.5,76 70.6,80.3 C66.7,84.7 60.6,88.6 55,90.4 C49.5,92.1 41.7,91.7 37.2,90.6 C32.7,89.4 29.4,84.8 27.8,83.6',
    'M44.5,53.7 L80.3,55.5',
  ],
  // Ю: stem down; bar left to right; ring from the top, counterclockwise
  'ru:letter:Ю': [
    'M16.6,20 L16.6,91.3',
    'M15.4,53.7 L42.7,55.8',
    'M67.9,19.7 C65,20.8 55.3,22.3 50.9,26 C46.5,29.8 43.3,36.6 41.7,42.1 C40.1,47.7 40.8,53.7 41.2,59.5 C41.6,65.3 41.6,71.8 44.3,76.9 C46.9,82 52.1,87.7 57.2,89.9 C62.2,92.1 69.5,92.1 74.6,90.2 C79.7,88.3 84.7,83.6 87.8,78.7 C90.9,73.7 92.4,66.5 93.1,60.5 C93.8,54.6 93.4,48.4 91.8,42.8 C90.3,37.2 87.8,30.8 83.7,26.9 C79.7,23.1 70.4,20.9 67.7,19.7',
  ],
  // Я: right stem down; bowl from the top of the stem left, round and back to the stem; leg from the bowl down left
  'ru:letter:Я': [
    'M76.9,19.8 L76.9,91.2',
    'M78.7,20.3 C75.1,20.3 63.7,18.8 57.3,20.3 C51,21.8 43,24.8 40.4,29.6 C37.8,34.3 38.6,44.4 41.5,49 C44.5,53.6 52.2,55.6 58.3,56.9 C64.4,58.3 74.9,57.2 78.2,57.2',
    'M51.9,51.7 L30.1,90.1',
  ],
  // а: bowl from the top right, counterclockwise; stem down
  'ru:letter:а': [
    'M71.8,58.3 C70.6,55.9 68.9,45.8 64.7,43.7 C60.5,41.6 51.3,43.1 46.5,45.8 C41.7,48.4 38,54.2 35.9,59.5 C33.8,64.8 32.4,72.2 34.1,77.5 C35.7,82.9 41.4,91.1 45.6,91.8 C49.7,92.5 54.2,83.7 58.9,81.5 C63.5,79.3 71.2,79.2 73.5,78.5 C75.9,77.9 73,77.9 72.9,77.8',
    'M70.3,43 L72.7,91.4',
  ],
  // б: one stroke: hook from the top right, down the left side, round the bowl
  'ru:letter:б': [
    'M73.3,18 C70,18.5 59.2,18.7 53.6,21.3 C48,23.8 42.8,28.1 39.7,33.2 C36.6,38.3 36.1,45.7 35.1,51.8 C34.2,57.9 32.9,64 34,69.8 C35.1,75.7 37.5,83.4 41.6,87 C45.8,90.7 53.7,93.1 59,91.7 C64.3,90.3 71.1,83.9 73.6,78.7 C76.2,73.5 76.4,65.8 74.5,60.5 C72.6,55.2 67.2,48.3 62.2,46.6 C57.2,44.9 49.3,47.9 44.5,50.5 C39.6,53.1 35.2,60.3 33.3,62.3',
  ],
  // в: stem down; upper bowl from the top round into the stem; lower bowl from the stem round to the baseline
  'ru:letter:в': [
    'M36.9,43.2 L36.9,91.6',
    'M35.5,43 C39,43 50.9,40.7 56.9,42.8 C62.8,45 71,51.7 71,55.7 C71,59.7 62.6,65 56.7,66.8 C50.9,68.7 39.4,66.8 36,66.8',
    'M36,66.8 C39,66.8 48.3,65.9 54,66.8 C59.7,67.7 67.6,68.9 70.3,72.3 C72.9,75.7 72.8,83.9 69.9,87.2 C67,90.5 58.7,91.3 52.9,92.1 C47.2,92.9 38.4,92 35.4,91.9',
  ],
  // г: stem down; top bar left to right
  'ru:letter:г': ['M39.3,43.8 L39.3,91.2', 'M38,44.2 L71.5,44.2'],
  // д: left leg down from the bar's left end, curving left; top bar left to right; right stem down; base from the left foot's bottom up, across to the right and down the right foot
  'ru:letter:д': [
    'M49.5,44.2 C49,46.4 48.3,51.9 46.8,57.5 C45.3,63.1 42.2,72.2 40.3,77.8 C38.4,83.4 36.3,88.9 35.5,91.1',
    'M49.5,44.2 L73.2,44.2',
    'M73.2,44.2 L72.8,91.1',
    'M26.8,102.1 L27.2,91.1 L81.6,91.1 L82.2,102.1',
  ],
  // е: bar left to right; then counterclockwise round up, over and down to the bottom right
  'ru:letter:е': [
    'M34.6,63.9 L74.4,66.8 C73.6,63.8 73.2,52.8 69.5,48.9 C65.7,44.9 57,42.4 51.7,43.2 C46.5,44.1 40.7,49.1 38,53.9 C35.2,58.7 34.5,66.4 35.5,72 C36.4,77.6 39.3,84.4 43.6,87.7 C47.8,90.9 55.8,91.9 61,91.7 C66.3,91.6 72.7,87.7 75.1,86.9',
  ],
  // ё: as е; then two dots, left then right
  'ru:letter:ё': [
    'M34.6,63.9 L74.4,66.8 C73.6,63.8 73.2,52.8 69.5,48.9 C65.7,44.9 57,42.4 51.7,43.2 C46.5,44.1 40.7,49.1 38,53.9 C35.2,58.7 34.5,66.4 35.5,72 C36.4,77.6 39.3,84.4 43.6,87.7 C47.8,90.9 55.8,91.9 61,91.7 C66.3,91.6 72.7,87.7 75.1,86.9',
    'M45,21 L45,24',
    'M67.6,21 L67.6,24',
  ],
  // ж: stem down; left upper arm down into the stem; left leg from the stem down left; right upper arm down into the stem; right leg from the stem down right
  'ru:letter:ж': [
    'M54.4,44 L54.4,91.2',
    'M24.3,41.2 L38,64.8',
    'M42.7,61.5 L18.9,87.9',
    'M84.5,41.2 L70.3,66.3',
    'M65,61.7 L90.5,87',
  ],
  // з: one stroke: over the top, in to the middle, round the bottom
  'ru:letter:з': [
    'M37.4,46.4 C39.8,45.9 46.7,43 51.8,43.2 C56.9,43.4 66,44.1 68.3,47.5 C70.6,50.8 68.4,60.1 65.5,63.2 C62.5,66.2 53,65.5 50.5,65.9 C53.5,66.8 65.3,67.7 68.3,71.3 C71.3,74.8 71.9,83.6 68.8,87.1 C65.7,90.6 55.2,91.9 49.7,92.1 C44.2,92.2 38.1,88.6 35.8,87.9',
  ],
  // и: left stem down; right stem down; diagonal from top right down to bottom left
  'ru:letter:и': ['M35.2,43.8 L35.3,91.5', 'M73.2,43.6 L74.1,91.2', 'M73.9,43.6 L35.2,91.6'],
  // й: as и; then the breve above, left to right
  'ru:letter:й': [
    'M35.2,43.8 L35.3,91.5',
    'M73.2,43.6 L74.1,91.2',
    'M73.9,43.6 L35.2,91.6',
    'M41.5,19.4 C43.7,21.1 50.2,29.5 54.5,29.5 C58.8,29.5 65.2,21.1 67.4,19.4',
  ],
  // к: stem down; upper arm from top right into the stem; leg from the stem down right
  'ru:letter:к': ['M36.7,44 L36.8,91.3', 'M73,41.3 L45.3,75.5', 'M53.7,60.9 L72.7,89.6'],
  // л: left leg down from the top, curving left; top bar left to right and right stem down
  'ru:letter:л': [
    'M53.2,43.3 C52.4,46.4 50.3,55.6 48.8,61.6 C47.3,67.6 46.8,74.4 43.9,79.3 C41,84.1 33.5,88.8 31.4,90.7',
    'M58.6,43.9 L75.3,43.9 L75.3,91.3',
  ],
  // м: left stem down; V down to the middle and up to the top right; right stem down
  'ru:letter:м': [
    'M29.4,43.8 L27.8,91.3',
    'M32.4,41.9 L54.3,88.5 L76.6,41.8',
    'M79.2,44 L81.1,91.3',
  ],
  // н: left stem down; right stem down; crossbar left to right
  'ru:letter:н': ['M36,43.8 L36,91.2', 'M73,43.8 L73,91.2', 'M34.8,65.4 L74.2,65.4'],
  // о: one stroke: from the top, counterclockwise round
  'ru:letter:о': [
    'M54.5,43.3 C51.9,44.6 42,47.3 38.5,51.6 C35.1,55.8 33.7,63.1 33.8,68.7 C33.9,74.4 35.4,81.3 39.1,85.2 C42.8,89.1 50.7,92.2 55.9,92 C61.2,91.7 67.3,88 70.5,83.8 C73.7,79.6 75.3,72.2 75.1,66.6 C75,61 73.3,54 69.8,50.1 C66.4,46.3 57,44.4 54.5,43.2',
  ],
  // п: left stem down; top bar left to right and right stem down
  'ru:letter:п': ['M36.2,43.8 L36.2,91.2', 'M35,43.9 L71.8,43.9 L72.1,91.2'],
  // р: stem down through the descender; bowl from the top of the stem, clockwise round back to the stem
  'ru:letter:р': [
    'M36.4,44 L36.7,103.7',
    'M37.2,55.4 C39.9,53.6 47.7,45.6 53.3,44.7 C58.9,43.7 67.2,45.5 71,49.6 C74.7,53.7 76.1,63.1 75.7,69.3 C75.2,75.5 72.7,83.3 68.3,86.9 C63.8,90.4 54.5,91.5 49.1,90.6 C43.7,89.6 38.2,82.7 36,81.1',
  ],
  // с: one stroke: from the top right, counterclockwise round to the bottom right
  'ru:letter:с': [
    'M73,49.3 C71,48.3 65.8,43.4 60.9,43.5 C56.1,43.6 47.8,46.3 43.9,50.1 C39.9,54 37.6,60.8 37.3,66.6 C37.1,72.3 38.9,80.4 42.6,84.6 C46.2,88.8 54,91.6 59.2,91.9 C64.3,92.2 71,87.5 73.4,86.7',
  ],
  // т: top bar left to right; stem down
  'ru:letter:т': ['M33.1,43.9 L75.9,43.9', 'M54.4,43.8 L54.4,91.2'],
  // у: left arm down right into the right arm; right arm down left through the descender with a hook to the left
  'ru:letter:у': [
    'M34.5,43.5 L52.6,86.5',
    'M77.9,43.6 C76.5,46.6 72.6,55.8 69.7,61.8 C66.8,67.8 63.8,73.8 60.4,79.6 C57.1,85.3 53.4,92.3 49.5,96.2 C45.7,100.2 39.5,102 37.5,103.1',
  ],
  // ф: stem down through the ascender and descender; oval from the top, counterclockwise
  'ru:letter:ф': [
    'M54.5,17.9 L54.5,103.7',
    'M50.5,44.6 C48.4,45.2 42.1,45.6 38.1,48.5 C34.2,51.5 28,57 26.8,62.2 C25.5,67.5 27.4,75.3 30.6,79.9 C33.8,84.4 40.1,87.8 45.8,89.3 C51.4,90.9 58.9,90.7 64.4,89 C70,87.3 76.2,83.7 79.1,79 C82,74.4 83.5,66.4 82,61.2 C80.4,56 73.8,50.7 69.9,48 C66,45.2 60.4,45.1 58.5,44.6',
  ],
  // х: diagonal from top left down right; diagonal from top right down left
  'ru:letter:х': ['M35.9,40.8 L73.5,93.7', 'M74.2,41.3 L34.7,93.2'],
  // ц: left stem down; right stem down; base left to right with the tail down at the right
  'ru:letter:ц': [
    'M33.7,43.8 L33.9,91.2',
    'M67.4,43.8 L67.4,91.2',
    'M32.6,92.3 L74.7,89.4 L78.1,102.1',
  ],
  // ч: left arm down, curving right into the right stem; right stem down
  'ru:letter:ч': [
    'M38.3,43.8 C38.5,47 36.5,58.4 39.4,62.8 C42.4,67.1 50.5,69.5 56,69.7 C61.4,70 69.4,65.2 72.1,64.3',
    'M70.4,43.8 L70.5,91.3',
  ],
  // ш: left, middle and right stems down; base left to right
  'ru:letter:ш': [
    'M25.4,43.8 L25.6,91.2',
    'M54.4,43.8 L54.4,91.2',
    'M83.5,43.8 L83.6,91.3',
    'M24.4,91.1 L85.1,91.1',
  ],
  // щ: left, middle and right stems down; base left to right with the tail down at the right
  'ru:letter:щ': [
    'M21.4,43.8 L21.7,91.2',
    'M50.5,43.8 L50.5,91.2',
    'M79.7,43.8 L79.7,91.2',
    'M20.1,90.4 L87.4,91 L90.3,102.1',
  ],
  // ъ: bar left to right and stem down; bowl from the stem round back to the baseline
  'ru:letter:ъ': [
    'M25.1,43.9 L47.6,43.9 L46.6,91.7',
    'M45.5,63.9 C48.4,63.9 57.3,63 63.1,64 C68.9,64.9 77.8,65.9 80.6,69.6 C83.4,73.4 82.9,82.6 79.9,86.4 C76.9,90.1 68.3,91.1 62.6,92 C56.9,92.9 48.4,91.8 45.5,91.8',
  ],
  // ы: stem down; bowl from the stem round back to the baseline; right stem down
  'ru:letter:ы': [
    'M26.8,43.8 L26.5,91.3',
    'M25.6,63.9 C28.7,63.9 38.6,63 44.4,63.9 C50.2,64.8 57.7,65.7 60.2,69.6 C62.6,73.4 61.9,83.3 59,87.1 C56.1,90.8 48.5,91.1 42.8,91.9 C37.2,92.7 28,91.8 25.1,91.8',
    'M81.9,43.8 L82.3,91.3',
  ],
  // ь: stem down; bowl from the stem round back to the baseline
  'ru:letter:ь': [
    'M37.1,43.8 L36.8,91.3',
    'M36,63.9 C39.1,63.9 48.8,63 54.6,64 C60.4,64.9 68.3,65.8 70.7,69.6 C73.2,73.5 72.2,83.5 69.2,87.3 C66.3,91 58.9,91.3 53.3,92 C47.7,92.7 38.4,91.7 35.4,91.7',
  ],
  // э: curve from the top left over the top and round to the bottom left; bar left to right
  'ru:letter:э': [
    'M37.7,46.9 C40.1,46.2 47.1,42.4 52.1,43.2 C57.1,44 64.2,47.4 67.8,51.5 C71.5,55.6 74,62.4 73.9,67.7 C73.8,73.1 70.9,79.5 67.3,83.5 C63.7,87.5 57.3,91.2 52.1,91.9 C46.9,92.6 38.9,88.2 36.2,87.5',
    'M44.5,64.1 L73,68.5',
  ],
  // ю: stem down; bar left to right; ring from the top, counterclockwise
  'ru:letter:ю': [
    'M23.2,44 L25.1,91.4',
    'M23,74.6 L37.8,64.3',
    'M64.1,43 C61.4,44.4 51.6,47.3 48,51.4 C44.5,55.5 42.5,62 42.7,67.7 C42.8,73.3 45.4,81 48.9,85.1 C52.5,89.2 58.9,92.5 64.1,92.3 C69.3,92.1 76.6,88.2 80.1,83.9 C83.7,79.6 85.6,72.2 85.5,66.5 C85.3,60.9 82.8,54.1 79.2,50.2 C75.7,46.3 66.6,44.2 64.1,43',
  ],
  // я: right stem down; bowl from the top of the stem left, round and back to the stem; leg from the bowl down left
  'ru:letter:я': [
    'M72.4,43.5 L72.1,91.2',
    'M73.4,43.1 C69.8,43.1 57.2,40.8 51.6,43.1 C46,45.5 39.4,52.6 39.8,56.9 C40.3,61.3 48.6,67.1 54.2,69 C59.8,70.9 70.2,68.6 73.4,68.6',
    'M49,65.1 L36.2,91',
  ],
};
