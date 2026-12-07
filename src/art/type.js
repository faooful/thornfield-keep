// Lettering drawn by code: two cuts of a bold, high-contrast serif, set on the dot grid and cut hard, never dithered.
// `text` is a hand-cut bitmap, 9 dots to the capital, for words and small figures; `display` is built
// from strokes and rings, 15 dots to the capital, with hairlines of one dot and stems of three, for titles, headings and
// big figures. Italics are the same letters sloped a dot every four rows.
//
// UK.Type.draw sets a line in a 2D canvas as pure ink on a paper halo. For the page around the field the same letters are
// built into TrueType fonts in memory and added to document.fonts as "Ink Text" (one dot = 1 CSS pixel at 13px, 2 at
// 26px) and "Ink Display" (one dot = 1 CSS pixel at 21px, 2 at 42px). No font files, no system fonts.
(function (UK) {
  'use strict';

  // ---- text: blocks of "<char> <first row>" and rows; rows 0 to 12, the baseline under row 9 ----
  const TEXT = `
A 1
...##....
...##....
..#.##...
..#.##...
.#...##..
.######..
.#....##.
#.....##.
###..####

B 1
######..
.##..##.
.##..##.
.##..##.
.#####..
.##..##.
.##..##.
.##..##.
######..

C 1
..#####.
.##...##
##.....#
##......
##......
##......
##.....#
.##...##
..#####.

D 1
######...
.##..##..
.##...##.
.##...##.
.##...##.
.##...##.
.##...##.
.##..##..
######...

E 1
########
.##....#
.##.....
.##..#..
.#####..
.##..#..
.##.....
.##....#
########

F 1
########
.##....#
.##.....
.##..#..
.#####..
.##..#..
.##.....
.##.....
####....

G 1
..#####..
.##...##.
##.....#.
##.......
##.......
##..#####
##....##.
.##...##.
..#####..

H 1
####..####
.##....##.
.##....##.
.##....##.
.########.
.##....##.
.##....##.
.##....##.
####..####

I 1
####
.##.
.##.
.##.
.##.
.##.
.##.
.##.
####

J 1
..####
...##.
...##.
...##.
...##.
...##.
...##.
#..##.
.###..

K 1
####.####
.##...#..
.##..#...
.##.#....
.####....
.##.##...
.##..##..
.##...##.
####.####

L 1
####....
.##.....
.##.....
.##.....
.##.....
.##.....
.##.....
.##....#
########

M 1
###.....###
.##.....##.
.###...###.
.#.##.#.##.
.#.##.#.##.
.#..##..##.
.#..##..##.
.#......##.
###....####

N 1
###...####
.##....#..
.###...#..
.#.##..#..
.#..##.#..
.#...###..
.#....##..
.#.....#..
###....#..

O 1
..#####..
.##...##.
##.....##
##.....##
##.....##
##.....##
##.....##
.##...##.
..#####..

P 1
######..
.##..##.
.##..##.
.##..##.
.#####..
.##.....
.##.....
.##.....
####....

Q 1
..#####..
.##...##.
##.....##
##.....##
##.....##
##.....##
##.....##
.##...##.
..#####..
.....###.

R 1
######...
.##..##..
.##..##..
.##..##..
.#####...
.##.##...
.##..##..
.##..##..
####..###

S 1
.####.#
##...##
##....#
.###...
...###.
.....##
#....##
##...##
#.####.

T 1
##########
#...##...#
....##....
....##....
....##....
....##....
....##....
....##....
...####...

U 1
####..####
.##....#..
.##....#..
.##....#..
.##....#..
.##....#..
.##....#..
.##...##..
..####....

V 1
####..####
.##....#..
.##....#..
..##..#...
..##..#...
...##.#...
...###....
....##....
....#.....

W 1
###..###..###
.##...##...#.
.##...##...#.
..##.#.##.#..
..##.#.##.#..
..##.#.##.#..
...###..###..
...##....##..
...#.....#...

X 1
####.####
.##...#..
..##.#...
...###...
...##....
...###...
..#.##...
.#...##..
####.####

Y 1
####..####
.##....#..
..##..#...
..##..#...
...###....
....##....
....##....
....##....
...####...

Z 1
########
#....##.
....##..
...##...
...##...
..##....
.##.....
##.....#
########

a 4
.####..
##..##.
...###.
.##.##.
##..##.
.###.##

b 0
###....
.##....
.##....
.##....
.##.##.
.###.##
.##..##
.##..##
.##..##
.#.###.

c 4
.####.
##..##
##....
##....
##...#
.####.

d 0
...###.
....##.
....##.
....##.
.##.##.
##.###.
##..##.
##..##.
##..##.
.###.##

e 4
.####.
##..##
######
##....
##...#
.####.

f 0
..###.
.##..#
.##...
.##...
#####.
.##...
.##...
.##...
.##...
####..

g 4
.###.##
##..##.
##..##.
##..##.
##..##.
.#####.
....##.
#...##.
.####..

h 0
###.....
.##.....
.##.....
.##.....
.##.##..
.###.##.
.##..##.
.##..##.
.##..##.
###..###

i 2
.##.
....
###.
.##.
.##.
.##.
.##.
####

j 2
..##.
.....
.###.
..##.
..##.
..##.
..##.
..##.
..##.
#.##.
.##..

k 0
###.....
.##.....
.##.....
.##.....
.##.###.
.##.#...
.####...
.##.##..
.##..##.
###.####

l 0
###.
.##.
.##.
.##.
.##.
.##.
.##.
.##.
.##.
####

m 4
##.##..##..
.###.##.##.
.##..##..##
.##..##..##
.##..##..##
###.###.###

n 4
##.##...
.###.##.
.##..##.
.##..##.
.##..##.
###..###

o 4
.#####.
##...##
##...##
##...##
##...##
.#####.

p 4
##.###.
.##..##
.##..##
.##..##
.##..##
.#####.
.##....
.##....
####...

q 4
.###.##.
##..##..
##..##..
##..##..
##..##..
.#####..
....##..
....##..
...####.

r 4
##.###
.###.#
.##...
.##...
.##...
####..

s 4
.####.
##...#
.###..
...##.
#...##
.####.

t 1
..#...
.##...
.##...
#####.
.##...
.##...
.##...
.##..#
..###.

u 4
###.###.
.##..##.
.##..##.
.##..##.
.##.###.
..##.###

v 4
###..###
.##...#.
.##...#.
..##.#..
..###...
...#....

w 4
###..#..###
.##.###..#.
.##.#.##.#.
..###.###..
..##...##..
...#....#..

x 4
###..###
.##..#..
..###...
..###...
.#..##..
###..###

y 4
###..###
.##...#.
.##...#.
..##.#..
..###...
...##...
...#....
#.#.....
##......

z 4
######
#..##.
..##..
.##...
##...#
######

0 1
..###..
.##.##.
##...##
##...##
##...##
##...##
##...##
.##.##.
..###..

1 1
...##..
.####..
...##..
...##..
...##..
...##..
...##..
...##..
.######

2 1
.####..
##..##.
....##.
....##.
...##..
..##...
.##....
##...#.
######.

3 1
.####..
##..##.
....##.
....##.
..###..
....##.
....##.
##..##.
.####..

4 1
....##.
...###.
..#.##.
.#..##.
#...##.
#######
....##.
....##.
...####

5 1
######.
##.....
##.....
#####..
....##.
....##.
....##.
##..##.
.####..

6 1
..###..
.##....
##.....
#####..
##..##.
##..##.
##..##.
##..##.
.####..

7 1
#######
#....##
....##.
....##.
...##..
...##..
..##...
..##...
..##...

8 1
.####..
##..##.
##..##.
.####..
##..##.
##..##.
##..##.
##..##.
.####..

9 1
.####..
##..##.
##..##.
##..##.
.#####.
....##.
....##.
...##..
.###...

. 8
##
##

, 8
##
##
.#
#.

: 4
##
##
..
..
##
##

; 4
##
##
..
..
##
##
.#
#.

! 1
##
##
##
##
##
##
..
##
##

? 1
.####.
##..##
....##
...##.
..##..
..##..
......
..##..
..##..

' 1
##
##
.#

’ 1
##
##
.#
#.

‘ 1
.#
#.
##
##

" 1
##.##
##.##
.#..#

“ 1
.#..#
#..#.
##.##
##.##

” 1
##.##
##.##
.#..#
#..#.

- 6
####
####

– 6
######

— 6
##########

− 4
######
######

+ 2
..##..
..##..
######
######
..##..
..##..

= 3
######
......
######

× 3
#.....#
.#...#.
..#.#..
...#...
..#.#..
.#...#.
#.....#

/ 0
.....#
....##
....#.
...##.
...#..
..##..
..#...
.##...
.#....
##....
#.....

( 0
...#
..#.
.##.
.#..
##..
##..
##..
##..
.#..
.##.
..#.
...#

) 0
#...
.#..
.##.
..#.
..##
..##
..##
..##
..#.
.##.
.#..
#...

[ 0
####
##..
##..
##..
##..
##..
##..
##..
##..
##..
##..
####

] 0
####
..##
..##
..##
..##
..##
..##
..##
..##
..##
..##
####

& 1
..###....
.##.##...
.##.##...
..###....
.###..###
##.##..#.
##..###..
##...##..
.####.###

% 1
.##....#.
#..#..#..
#..#..#..
.##..#...
....#....
...#..##.
..#..#..#
..#..#..#
.#....##.

· 5
##
##

… 8
##.##.##
##.##.##

← 3
..#......
.##......
#########
.##......
..#......

→ 3
......#..
......##.
#########
......##.
......#..

# 1
..#..#.
..#..#.
#######
.#..#..
.#..#..
#######
.#..#..
.#..#..
#..#...

* 1
..#..
#.#.#
.###.
#.#.#
..#..

< 3
....##
..##..
##....
..##..
....##

> 3
##....
..##..
....##
..##..
##....

_ 10
#######

@ 1
..#####..
.#.....#.
#..###..#
#.#..#..#
#.#..#..#
#..##.##.
.#.......
..#####..

$ 0
...#...
.#####.
##.#.##
##.#...
.###...
...###.
...#.##
##.#.##
.#####.
...#...

| 0
##
##
##
##
##
##
##
##
##
##
##
##
`;

  // ---- display: rows 0 to 20, the capitals on rows 1 to 15, the x-height rows 6 to 15, the baseline under row 15 ----
  // Commands, ';' between them. | x y0 y1 [w]: a stem (w wide, 3 if left out). / x0 y0 x1 y1 w: a slanted stroke whose
  // left edge runs from x0 to x1. - x0 x1 y: a run. o cx cy rx ry tx ty [a0 a1]: an elliptic ring tx thick at its sides
  // and ty at top and bottom, kept between two angles (degrees, 0 east, 90 south). O cx cy rx ry: a filled ellipse.
  // T x y / B x y: a full serif at the top or foot of the stem at x, bracketed; Tl x y, Bl x y: its left half only;
  // t x y, b x y: the small serif of a lower-case stem; l x y: its left half. Rows in [ ] are drawn as they are.
  const DISPLAY = {
    A: '/ 7 1 12 14 3; / 7 1 1 15 1; - 7 8 1; - 3 11 10; - 0 4 15; - 10 16 15',
    B: '| 2 1 15; Tl 2 1; Bl 2 15; - 2 8 1; - 2 9 15; - 2 8 8; o 8 4.5 5 3.5 3 1 270 450; o 8.5 12 5.5 4 3 1 270 450',
    C: 'o 7.5 8.5 7.5 7.5 3.2 1 40 320; | 12 1 5 1; | 13 12 15 1',
    D: '| 2 1 15; Tl 2 1; Bl 2 15; - 2 6 1; - 2 6 15; o 6 8.5 9 7.5 3.2 1 270 450',
    E: '| 2 1 15; Tl 2 1; Bl 2 15; - 2 13 1; - 2 13 15; | 13 1 4 1; | 13 12 15 1; - 5 9 8; | 9 6 10 1',
    F: '| 2 1 15; Tl 2 1; B 2 15; - 2 13 1; | 13 1 4 1; - 5 9 8; | 9 6 10 1',
    G: 'o 7.5 8.5 7.5 7.5 3.2 1 40 320; | 12 1 5 1; | 11 9 15 3; - 8 15 9',
    H: '| 2 1 15; | 11 1 15; T 2 1; B 2 15; T 11 1; B 11 15; - 5 10 8',
    I: '| 2 1 15; T 2 1; B 2 15',
    J: '| 5 1 12; T 5 1; o 4.5 11.5 4 4 3 1 0 150; O 1.6 13.4 1.6 1.6',
    K: '| 2 1 15; T 2 1; B 2 15; / 12 1 5 8 1; / 5 8 12 15 3; - 10 15 1; - 10 16 15',
    L: '| 2 1 15; T 2 1; Bl 2 15; - 2 13 15; | 13 11 15 1',
    M: '| 2 1 15 1; / 2 1 8 15 3; / 10 15 14 1 1; | 14 1 15; - 0 4 1; - 0 4 15; Tr 14 1; B 14 15',
    N: '| 2 1 15 1; / 2 1 11 15 3; | 13 1 15 1; - 0 4 1; - 0 4 15; - 11 15 1',
    O: 'o 7.5 8.5 7.5 7.5 3.2 1',
    P: '| 2 1 15; Tl 2 1; B 2 15; - 2 8 1; - 2 8 8; o 8.5 4.5 5.5 3.5 3 1 270 450',
    Q: 'o 7.5 8.5 7.5 7.5 3.2 1; / 8 15 11 18 2',
    R: '| 2 1 15; Tl 2 1; B 2 15; - 2 8 1; - 2 8 8; o 8.5 4.5 5.5 3.5 3 1 270 450; / 7 8 12 15 3; - 11 16 15',
    S: '[1 ...######.#.|.###....###.|###......##.|###.......#.|####........|.#####......|..######....|....######..|......#####.|........####|#........###|#........###|##.......##.|###.....##..|#.######....]',
    T: '- 0 14 1; | 6 1 15; B 6 15; | 0 1 4 1; | 14 1 4 1',
    U: '[1 #######...#####|.#####......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..###.......#..|..####.....##..|...####...##...|.....#####.....]',
    V: '/ 2 1 7 15 3; / 13 1 9 15 1; - 0 6 1; - 10 15 1',
    W: '/ 2 1 6 15 3; / 11 3 7 15 1; / 10 3 14 15 3; / 20 1 16 15 1; - 10 12 3; - 0 6 1; - 17 22 1',
    X: '/ 2 1 11 15 3; / 12 1 3 15 1; - 0 6 1; - 10 15 1; - 0 5 15; - 9 15 15',
    Y: '/ 2 1 6 8 3; / 13 1 8 8 1; | 6 8 15; B 6 15; - 0 6 1; - 10 15 1',
    Z: '- 0 12 1; - 0 12 15; / 9 2 1 14 3; | 0 1 4 1; | 12 12 15 1',
    a: '[6 .#####....|##...##...|###..###..|.....###..|..######..|.##..###..|###..###..|###..###..|###.####..|.###.####.]',
    b: '[0 ####.......|.###.......|.###.......|.###.......|.###.......|.###.......|.###.####..|.####...##.|.###....###|.###....###|.###....###|.###....###|.###....###|.###....###|.####...##.|.#.#####...]',
    c: '[6 ...#####.|.###...##|###....##|###......|###......|###......|###......|###.....#|.###...#.|...####..]',
    d: '[0 ......####.|.......###.|.......###.|.......###.|.......###.|.......###.|..####.###.|.##...####.|###....###.|###....###.|###....###.|###....###.|###....###.|###....###.|.##...####.|..####.####]',
    e: '[6 ...####...|.##...##..|###...###.|###...###.|#########.|###.......|###.......|###.....#.|.###...#..|...####...]',
    f: '[0 ....####|..##..##|.###....|.###....|.###....|.###....|#######.|.###....|.###....|.###....|.###....|.###....|.###....|.###....|.###....|#####...]',
    g: '[6 ..####.###|.##..###..|###...###.|###...###.|###...###.|.##..###..|..####....|.##.......|.#######..|..#######.|.#.....###|##......##|##.....##.|.#######..]',
    h: '[0 ####.......|.###.......|.###.......|.###.......|.###.......|.###.......|.###.###...|.####..##..|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|#####.#####]',
    i: '[1 ..#..|.###.|..#..|.....|.....|####.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|#####]',
    j: '[1 ...#..|..###.|...#..|......|......|.####.|..###.|..###.|..###.|..###.|..###.|..###.|..###.|..###.|..###.|..###.|..###.|#.###.|####..]',
    k: '[0 ####.......|.###.......|.###.......|.###.......|.###.......|.###.......|.###..#####|.###...#...|.###..#....|.###.#.....|.#####.....|.###.###...|.###..###..|.###...###.|.###....###|#####..####]',
    l: '[0 ####.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|#####]',
    m: '[6 ####.###..###....|.####..####.##...|.###...###...###.|.###...###...###.|.###...###...###.|.###...###...###.|.###...###...###.|.###...###...###.|.###...###...###.|#####.#####.#####]',
    n: '[6 ####.###...|.####..##..|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|#####.#####]',
    o: '[6 ...#####...|.###...###.|###.....###|###.....###|###.....###|###.....###|###.....###|###.....###|.###...###.|...#####...]',
    p: '[6 ####.####..|.####...##.|.###....###|.###....###|.###....###|.###....###|.###....###|.###....###|.####...##.|.###.####..|.###.......|.###.......|.###.......|.###.......|#####......]',
    q: '[6 ..####.###.|.##...####.|###....###.|###....###.|###....###.|###....###.|###....###.|###....###.|.##...####.|..####.###.|.......###.|.......###.|.......###.|.......###.|......#####]',
    r: '[6 ####.####|.####..##|.###.....|.###.....|.###.....|.###.....|.###.....|.###.....|.###.....|#####....]',
    s: '[6 ..#####.#|.##....##|###.....#|####.....|.######..|...######|......###|#......##|##....##.|#.#####..]',
    t: '[2 ..#....|.##....|.###...|.###...|######.|.###...|.###...|.###...|.###...|.###...|.###...|.###...|.###..#|..####.]',
    u: '[6 ####..####.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###...###.|.###..####.|..####.####]',
    v: '[6 #####..###.|.###....#..|.###....#..|..###..#...|..###..#...|...###.#...|...####....|....###....|....##.....|.....#.....]',
    w: '[6 ####..####..###.|.###...###...#..|.###...###...#..|..###.#.###.#...|..###.#.###.#...|...####..####...|...###...###....|....##....##....|....##....##....|.....#.....#....]',
    x: '[6 #####.####.|.###...#...|..###.#....|...####....|....###....|....####...|...#.###...|..#...###..|.#.....###.|####..#####]',
    y: '[6 #####..###.|.###....#..|.###....#..|..###..#...|..###..#...|...###.#...|...####....|....###....|....##.....|....#......|...#.......|..#........|###........|###........]',
    z: '[6 #########|#....###.|....###..|...###...|...###...|..###....|.###.....|.###....#|###.....#|#########]',
    0: 'o 5.5 8.5 5.5 7.5 3 1',
    1: '| 4 1 15; B 4 15; / 4 2 1 5 1',
    2: 'o 5.5 5.5 5 4.5 3 1 180 400; / 8 8 1 14 3; - 0 10 15; | 10 13 15 1; O 1.8 4.6 1.6 1.6',
    3: '[1 ..######...|.##....###.|###....###.|###....###.|.......###.|......###..|....####...|......###..|.......###.|........###|........###|###.....###|###.....###|.###...###.|...#####...]',
    4: '/ 8 1 0 11 1; | 7 1 15; - 0 10 11; B 7 15',
    5: '- 2 10 1; - 2 10 2; | 2 1 7 1; o 5 10.5 5 5.5 3 1 230 520; O 1.6 13.6 1.6 1.6',
    6: '[1 ....#####..|..###...##.|.###....###|.###.......|###........|###.#####..|####....##.|###.....###|###.....###|###.....###|###.....###|###.....###|###.....###|.###...###.|...#####...]',
    7: '- 0 10 1; - 0 10 2; / 8 3 4 15 3; | 0 1 4 1',
    8: 'o 5.5 4.5 4.5 3.5 2.5 1; o 5.5 11.5 5.5 4.5 3 1',
    9: '[1 ...#####...|.###...###.|###.....###|###.....###|###.....###|###.....###|###.....###|###.....###|.##....####|..#####.###|........###|.......###.|###....###.|.##...###..|..#####....]',
    '.': 'O 1.5 14.4 1.6 1.6',
    ',': 'O 1.5 14.4 1.6 1.6; / 2 15 0 18 1',
    ':': 'O 1.5 7.4 1.6 1.6; O 1.5 14.4 1.6 1.6',
    ';': 'O 1.5 7.4 1.6 1.6; O 1.5 14.4 1.6 1.6; / 2 15 0 18 1',
    '!': '| 0 1 10; O 1.5 14.4 1.6 1.6',
    '?': 'o 4.5 5 4.5 4 3 1 180 430; | 4 9 11 2; O 5 14.4 1.6 1.6',
    "'": '| 0 1 5 2',
    '’': 'O 1.5 2.4 1.6 1.6; / 2 3 0 6 1',
    '‘': 'O 1.5 4.6 1.6 1.6; / 1 0 2 3 1',
    '-': '- 0 5 10; - 0 5 11',
    '–': '- 0 9 10',
    '—': '- 0 17 10',
    '−': '- 0 9 9',
    '+': '| 4 4 14 1; - 0 9 9',
    '×': '/ 0 5 8 13 1; / 8 5 0 13 1',
    '/': '/ 8 0 0 17 2',
    '(': 'o 5 9 5 9 2 1 95 265',
    ')': 'o 0 9 5 9 2 1 -85 85',
    '&': 'o 4 4.5 3 3.5 2 1; / 2 7 12 15 2; o 5 11.5 5 4.5 3 1 30 300; - 10 14 9',
    '%': 'o 2.5 4 2.5 3 1 1; o 10.5 12.5 2.5 3 1 1; / 11 1 2 15 1',
    '←': '- 0 14 9; / 4 5 0 9 1; / 0 9 4 13 1',
  };

  const FACES = {
    text: { rows: 13, base: 10, track: 1, space: 3, cap: 9 },
    display: { rows: 21, base: 16, track: 2, space: 5, cap: 15 },
  };

  // A glyph: w columns of rows; px[y * w + x] is 1 where there is ink.
  const fromRows = (rows, start, H) => {
    const w = Math.max(1, ...rows.map((r) => r.length)), px = new Uint8Array(w * H);
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#' && start + j < H) px[(start + j) * w + i] = 1; });
    return { w, px };
  };
  const parseText = () => {
    const out = {};
    for (const block of TEXT.split(/\n\s*\n/)) {
      const lines = block.split('\n').filter((l) => l.length);
      if (!lines.length) continue;
      const head = lines[0], cut = head.lastIndexOf(' ');
      out[head.slice(0, cut)] = fromRows(lines.slice(1), +head.slice(cut + 1), FACES.text.rows);
    }
    return out;
  };
  const build = (spec, H) => {
    const dots = new Map(), set = (x, y) => { if (y >= 0 && y < H && x >= 0) dots.set(`${x},${y}`, [x, y]); }, run = (x0, x1, y) => { for (let x = x0; x <= x1; x++) set(x, y); };
    for (const raw of spec.split(';')) {
      const c = raw.trim();
      if (!c) continue;
      if (c[0] === '[') {
        const [start, ...rows] = c.slice(1, -1).split(/[ |]/);
        rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') set(i, +start + j); });
        continue;
      }
      const [k, ...a] = c.split(/\s+/), n = a.map(Number);
      if (k === '|') { const w = n[3] || 3; for (let y = n[1]; y <= n[2]; y++) run(n[0], n[0] + w - 1, y); }
      else if (k === '-') run(n[0], n[1], n[2]);
      else if (k === '/') { const [x0, y0, x1, y1, w] = n; for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) { const x = Math.round(x0 + (x1 - x0) * (y - y0) / (y1 - y0 || 1)); run(x, x + w - 1, y); } }
      else if (k === 'o' || k === 'O') {
        const [cx, cy, rx, ry, tx = 0, ty = 0, a0 = 0, a1 = 360] = n;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
          if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1) continue;
          if (k === 'o') {
            if (rx - tx > 0 && ry - ty > 0 && (dx / (rx - tx)) ** 2 + (dy / (ry - ty)) ** 2 < 1) continue;
            let ang = Math.atan2(dy, dx) * 180 / Math.PI;
            while (ang < a0) ang += 360;
            while (ang >= a0 + 360) ang -= 360;
            if (ang > a1) continue;
          }
          set(x, y);
        }
      } else {
        const [x, y] = n, top = k[0] === 'T' || k === 't' || k === 'l', s = top ? 1 : -1;
        if (k === 'T' || k === 'B') { run(x - 2, x + 4, y); run(x - 1, x + 3, y + s); }
        else if (k === 'Tl' || k === 'Bl') { run(x - 2, x + 2, y); run(x - 1, x + 2, y + s); }
        else if (k === 'Tr' || k === 'Br') { run(x, x + 4, y); run(x, x + 3, y + s); }
        else if (k === 't' || k === 'b') run(x - 1, x + 3, y);
        else if (k === 'l') run(x - 1, x + 2, y);
      }
    }
    const all = [...dots.values()], w = Math.max(1, ...all.map(([x]) => x + 1)), px = new Uint8Array(w * H);
    for (const [x, y] of all) px[y * w + x] = 1;
    return { w, px };
  };
  // the same letter sloped: a dot to the right for every four rows above the baseline
  const slope = (g, face) => {
    const { rows: H, base } = FACES[face], shift = (y) => Math.floor((base - 1 - y + 2) / 4), lo = shift(H - 1), hi = shift(0), w = g.w + hi - lo, px = new Uint8Array(w * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < g.w; x++) if (g.px[y * g.w + x]) px[y * w + x + shift(y) - lo] = 1;
    return { w, px, lead: -lo, adv: g.adv || g.w };
  };

  const cuts = {};
  const glyphs = (face, italic) => {
    const key = face + (italic ? ':i' : '');
    if (cuts[key]) return cuts[key];
    let set;
    if (italic) { set = {}; const up = glyphs(face, false); for (const ch in up) set[ch] = slope(up[ch], face); }
    else if (face === 'text') set = parseText();
    else {
      // what the display cut does not have is the text cut's letter, standing on the same baseline
      set = {}; const small = parseText(), H = FACES.display.rows, drop = FACES.display.base - FACES.text.base;
      for (const ch in small) { const g = small[ch], px = new Uint8Array(g.w * H); for (let i = 0; i < g.px.length; i++) if (g.px[i]) px[i + drop * g.w] = 1; set[ch] = { w: g.w, px }; }
      for (const ch in DISPLAY) set[ch] = build(DISPLAY[ch], H);
    }
    return (cuts[key] = set);
  };
  const advance = (g, f) => (g.adv || g.w) + f.track;

  // ---- in a canvas ----
  const sprites = new Map();
  // ink and halo pictures of one glyph; the halo is the ink grown by r dots, round
  const sprite = (face, italic, ch, r) => {
    const key = `${face}${italic}${ch}${r}`;
    let s = sprites.get(key);
    if (s) return s;
    const g = glyphs(face, italic)[ch], H = FACES[face].rows, make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const ink = make(g.w, H), halo = make(g.w + r * 2, H + r * 2), a = ink.getContext('2d'), b = halo.getContext('2d');
    a.fillStyle = '#000'; b.fillStyle = '#fff';
    for (let y = 0; y < H; y++) for (let x = 0; x < g.w; x++) if (g.px[y * g.w + x]) {
      a.fillRect(x, y, 1, 1);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r) b.fillRect(x + i + r, y + j + r, 1, 1);
    }
    sprites.set(key, s = { ink, halo, g });
    return s;
  };
  const chars = (str, face, italic) => { const set = glyphs(face, italic); return [...str].map((c) => (set[c] ? c : c === ' ' ? ' ' : '?')); };
  UK.Type = {
    FACES,
    glyphs,
    // width in dots
    measure(str, { face = 'text', italic = false } = {}) {
      const f = FACES[face], set = glyphs(face, italic);
      let w = 0;
      for (const c of chars(str, face, italic)) w += c === ' ' ? f.space + f.track : advance(set[c], f);
      return Math.max(0, w - f.track);
    },
    // A line of ink on a paper halo, (x, y) on its baseline. align: 'center', 'left' or 'right'.
    draw(g, str, x, y, { face = 'text', italic = false, align = 'center', halo = 2, scale = 1 } = {}) {
      const f = FACES[face], w = this.measure(str, { face, italic }) * scale;
      let px = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
      const top = Math.round(y) - f.base * scale, list = [];
      for (const c of chars(str, face, italic)) {
        if (c === ' ') { px += (f.space + f.track) * scale; continue; }
        const s = sprite(face, italic, c, halo);
        list.push([s, px - (s.g.lead || 0) * scale]); px += advance(s.g, f) * scale;
      }
      const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
      if (halo) for (const [s, at] of list) g.drawImage(s.halo, at - halo * scale, top - halo * scale, s.halo.width * scale, s.halo.height * scale);
      for (const [s, at] of list) g.drawImage(s.ink, at, top, s.ink.width * scale, s.ink.height * scale);
      g.imageSmoothingEnabled = sm;
    },
    // ---- as a TrueType font, one dot to 64 units ----
    font(face, italic) {
      const f = FACES[face], set = glyphs(face, italic), U = 64, upm = f.rows * U, list = [{ ch: null, g: { w: 0, px: new Uint8Array(0) } }, { ch: ' ', g: null }];
      for (const ch of Object.keys(set).sort((a, b) => a.codePointAt(0) - b.codePointAt(0))) list.push({ ch, g: set[ch] });
      // each glyph as rectangles: runs of ink in a row, stacked where the rows below repeat them
      const shapes = list.map(({ g }) => {
        if (!g || !g.w) return [];
        const rects = [], open = new Map();
        for (let y = 0; y < f.rows; y++) {
          const runs = [];
          for (let x = 0; x < g.w; x++) if (g.px[y * g.w + x]) { let e = x; while (e + 1 < g.w && g.px[y * g.w + e + 1]) e++; runs.push(`${x},${e}`); x = e; }
          for (const [k, r] of [...open]) if (!runs.includes(k)) { rects.push(r); open.delete(k); }
          for (const k of runs) if (open.has(k)) open.get(k).y1 = y; else { const [a, b] = k.split(',').map(Number); open.set(k, { x0: a, x1: b + 1, y0: y, y1: y }); }
        }
        for (const r of open.values()) rects.push(r);
        // dots to font units: y up from the baseline
        return rects.map((r) => [(r.x0 - (g.lead || 0)) * U, (f.base - r.y1 - 1) * U, (r.x1 - (g.lead || 0)) * U, (f.base - r.y0) * U]);
      });
      const adv = list.map(({ g, ch }) => (ch === ' ' ? (f.space + f.track) * U : g && g.w ? advance(g, f) * U : 0));
      return sfnt({ name: `Ink ${face === 'text' ? 'Text' : 'Display'}${italic ? ' Italic' : ''}`, italic, upm, ascent: f.base * U, descent: (f.rows - f.base) * U, cap: f.cap * U, list, shapes, adv });
    },
    // Add the four faces to the page; the page shows its words once they are in (style.css, html.type).
    install() {
      if (typeof document === 'undefined') return Promise.resolve();
      if (typeof FontFace === 'undefined') { document.documentElement.classList.add('type'); return Promise.resolve(); }
      const faces = [];
      for (const face of ['text', 'display']) for (const italic of [false, true]) {
        const ff = new FontFace(face === 'text' ? 'Ink Text' : 'Ink Display', this.font(face, italic), { style: italic ? 'italic' : 'normal', weight: '100 900', display: 'block' });
        document.fonts.add(ff); faces.push(ff.load());
      }
      return Promise.all(faces).then(() => document.documentElement.classList.add('type'), (e) => { document.documentElement.classList.add('type'); throw e; });
    },
  };

  // ---- the font file: head, hhea, maxp, OS/2, hmtx, cmap, loca, glyf, name, post ----
  function sfnt({ name, italic, upm, ascent, descent, cap, list, shapes, adv }) {
    const be = (n, bytes) => { const a = []; for (let i = bytes - 1; i >= 0; i--) a.push((n >>> (i * 8)) & 255); return a; };
    const u16 = (n) => be(n & 0xffff, 2), i16 = (n) => be((n + 0x10000) & 0xffff, 2), u32 = (n) => be(n >>> 0, 4);
    let xMin = 0, yMin = 0, xMax = 0, yMax = 0, maxPts = 0, maxCont = 0;
    const glyf = [], loca = [0];
    shapes.forEach((rects) => {
      if (rects.length) {
        const bx0 = Math.min(...rects.map((r) => r[0])), by0 = Math.min(...rects.map((r) => r[1])), bx1 = Math.max(...rects.map((r) => r[2])), by1 = Math.max(...rects.map((r) => r[3]));
        xMin = Math.min(xMin, bx0); yMin = Math.min(yMin, by0); xMax = Math.max(xMax, bx1); yMax = Math.max(yMax, by1);
        maxPts = Math.max(maxPts, rects.length * 4); maxCont = Math.max(maxCont, rects.length);
        const out = [...i16(rects.length), ...i16(bx0), ...i16(by0), ...i16(bx1), ...i16(by1)];
        rects.forEach((r, i) => out.push(...u16(i * 4 + 3)));
        out.push(...u16(0));
        const pts = [];
        for (const [x0, y0, x1, y1] of rects) pts.push([x0, y0], [x0, y1], [x1, y1], [x1, y0]);        // clockwise
        for (let i = 0; i < pts.length; i++) out.push(1);
        let px = 0, py = 0;
        for (const [x] of pts) { out.push(...i16(x - px)); px = x; }
        for (const [, y] of pts) { out.push(...i16(y - py)); py = y; }
        while (out.length % 4) out.push(0);
        glyf.push(...out);
      }
      loca.push(glyf.length);
    });
    const n = list.length, advMax = Math.max(...adv);
    const utf16 = (s) => { const a = []; for (const c of s) a.push(...u16(c.charCodeAt(0))); return a; };
    const names = [[1, name.replace(/ Italic$/, '')], [2, italic ? 'Italic' : 'Regular'], [3, name], [4, name], [5, 'Version 1.0'], [6, name.replace(/ /g, '')]];
    const strings = []; const recs = [];
    for (const [id, s] of names) { const b = utf16(s); recs.push(...u16(3), ...u16(1), ...u16(0x409), ...u16(id), ...u16(b.length), ...u16(strings.length)); strings.push(...b); }
    const nameT = [...u16(0), ...u16(names.length), ...u16(6 + recs.length), ...recs, ...strings];
    // cmap: format 4, one segment for each character, then the end
    const codes = list.map((l, i) => [l.ch && l.ch.codePointAt(0), i]).filter(([c]) => c !== null && c !== undefined && c < 0xffff).sort((a, b) => a[0] - b[0]);
    const segs = [...codes.map(([c, g]) => [c, c, g - c]), [0xffff, 0xffff, 1]], sc = segs.length;
    let sr = 1, es = 0; while (sr * 2 <= sc) { sr *= 2; es++; }
    const f4 = [...u16(4), ...u16(16 + sc * 8), ...u16(0), ...u16(sc * 2), ...u16(sr * 2), ...u16(es), ...u16((sc - sr) * 2)];
    for (const s of segs) f4.push(...u16(s[1])); f4.push(...u16(0));
    for (const s of segs) f4.push(...u16(s[0]));
    for (const s of segs) f4.push(...i16(((s[2] + 32768) % 65536) - 32768));
    for (const s of segs) f4.push(...u16(0));
    const cmap = [...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...f4];
    const tables = {
      head: [...u32(0x00010000), ...u32(0x00010000), ...u32(0), ...u32(0x5f0f3cf5), ...u16(0x000b), ...u16(upm), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...i16(xMin), ...i16(yMin), ...i16(xMax), ...i16(yMax), ...u16(italic ? 2 : 0), ...u16(8), ...i16(2), ...i16(1), ...i16(0)],
      hhea: [...u32(0x00010000), ...i16(ascent), ...i16(-descent), ...i16(0), ...u16(advMax), ...i16(0), ...i16(0), ...i16(xMax), ...i16(1), ...i16(0), ...i16(0), 0, 0, 0, 0, 0, 0, 0, 0, ...i16(0), ...u16(n)],
      maxp: [...u32(0x00010000), ...u16(n), ...u16(maxPts), ...u16(maxCont), ...u16(0), ...u16(0), ...u16(2), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u16(0)],
      'OS/2': [...u16(4), ...i16(Math.round(adv.reduce((a, b) => a + b, 0) / n)), ...u16(700), ...u16(5), ...u16(0), ...i16(upm / 2), ...i16(upm / 2), ...i16(0), ...i16(upm / 8), ...i16(upm / 2), ...i16(upm / 2), ...i16(0), ...i16(upm / 2), ...i16(64), ...i16(cap / 2), ...i16(0), 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(1), ...u32(0), ...u32(0), ...u32(0), 66, 73, 84, 83, ...u16((italic ? 1 : 64) | 128), ...u16(codes[0][0]), ...u16(Math.min(0xffff, codes[codes.length - 1][0])), ...i16(ascent), ...i16(-descent), ...i16(0), ...u16(ascent), ...u16(descent), ...u32(1), ...u32(0), ...i16(cap * 2 / 3), ...i16(cap), ...u16(0), ...u16(32), ...u16(1)],
      hmtx: adv.flatMap((a, i) => [...u16(a), ...i16(shapes[i].length ? Math.min(...shapes[i].map((r) => r[0])) : 0)]),
      cmap, loca: loca.flatMap((o) => u32(o)), glyf: glyf.length ? glyf : [0, 0, 0, 0], name: nameT,
      post: [...u32(0x00030000), ...u32(italic ? (-14 * 65536) >>> 0 : 0), ...i16(-upm / 8), ...i16(upm / 16), ...u32(0), ...u32(0), ...u32(0), ...u32(0), ...u32(0)],
    };
    const tags = Object.keys(tables).sort(), nt = tags.length;
    let sr2 = 1, es2 = 0; while (sr2 * 2 <= nt) { sr2 *= 2; es2++; }
    const head = [...u32(0x00010000), ...u16(nt), ...u16(sr2 * 16), ...u16(es2), ...u16(nt * 16 - sr2 * 16)], dir = [], body = [];
    let offset = 12 + nt * 16;
    for (const tag of tags) {
      const t = tables[tag], padded = t.concat(Array((4 - (t.length % 4)) % 4).fill(0));
      let sum = 0; for (let i = 0; i < padded.length; i += 4) sum = (sum + ((padded[i] << 24) | (padded[i + 1] << 16) | (padded[i + 2] << 8) | padded[i + 3])) >>> 0;
      dir.push(...[...tag].map((c) => c.charCodeAt(0)), ...u32(sum), ...u32(offset), ...u32(t.length));
      body.push(...padded); offset += padded.length;
    }
    return new Uint8Array([...head, ...dir, ...body]).buffer;
  }
})(globalThis.UK = globalThis.UK || {});
