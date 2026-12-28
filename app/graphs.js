// Example graphs for the app, in the course format, plus a drawing position per vertex.
// The graph editor adds the learner's own graph as GRAPHS.own.
// The text is kept here because a page opened from disk cannot read tests/T1.txt.
'use strict';

const GRAPHS = {
  towns: {
    label: 'Five towns',
    intro: 'Five towns need one cable network. Each number on a line is the cost of that cable.',
    // Same graph as tests/T2.txt (tests/lesson.test.js checks this).
    text: `5 7
0 1 2
0 2 6
1 2 3
1 3 8
2 3 5
2 4 7
3 4 9`,
    positions: [
      [80, 200, 'above'], [230, 75, 'above'], [280, 325, 'below'], [430, 90, 'above'], [560, 290, 'below'],
    ],
    names: ['Ashby', 'Birch', 'Cedar', 'Dale', 'Elm'],
  },
  campus: {
    label: 'Campus',
    intro: 'Seven campus buildings need one cable network. Each number on a line is the cost of that cable.',
    // Same graph as tests/T1.txt (tests/recorder.test.js checks this).
    text: `7 11
0 1 4
0 2 3
1 2 5
1 3 6
2 4 7
3 4 2
3 5 9
4 5 8
4 6 10
5 6 1
1 4 11`,
    // [x, y, side of the vertex where its key is written]
    positions: [
      [70, 200, 'above'], [215, 80, 'above'], [215, 320, 'below'], [400, 80, 'above'],
      [400, 320, 'below'], [570, 130, 'above'], [570, 320, 'below'],
    ],
  },
};

if (typeof module !== 'undefined') module.exports = { GRAPHS };
