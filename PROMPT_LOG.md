# Prompt log

One row per prompt that changed the project, added when it happens. Copy the prompt text exactly.
Write `\|` for a `|` inside a cell. Put exported conversations in `ai-sessions/` and name the file under Evidence.

| # | Date | Member | Tool and model | Goal | Prompt (exact text) | What the AI gave | What you did and why | How you checked | Evidence |
|---|------|--------|----------------|------|---------------------|------------------|----------------------|-----------------|----------|

## AI mistakes (at least 3 needed for the report)

| # | Log row | What was wrong | How you found it | How you fixed it | Evidence |
|---|---------|----------------|------------------|------------------|----------|
| 1 |  | Wrong explanation. While quizzing me on T1, Claude gave the hint "the only neighbours of 2 are 0 and 4". T1 also has the edge 1–2 with cost 5. | Claude noticed it itself in its next answer, when it compared the hint with the edge list of T1. | The explanation was corrected: vertex 1 joins through 0–1 (4), not through 2–1 (5). The case became the check on tutorial card 15. | `tests/T1.txt`, line `1 2 5`; `tests/lesson.test.js`, "next-edge check" |
| 2 |  | Wrong teaching text. The last step said "no other network connecting them is cheaper". This is false with negative costs, which the graph editor allows: a triangle with costs −1, −1, −1 has an MST of −2, but all three edges together cost −3. | Two testing agents (Claude Code) found it independently on self-made graphs with negative costs. | The text now says "no other spanning tree is cheaper". | `app/step-view.js`, `explain()` |
| 3 |  | Wrong teaching text. On a graph with three or more separate parts, the third tree was also called "a second tree". | Two testing agents found it independently: three vertices without edges, then Run Prim step by step. | The text now says "no edge joins it to any tree so far. So we start a new tree here". | `app/step-view.js`, `explain()` |
| 4 |  | Broken drawing. On tutorial card 10 ("What is an MST?") the right answer made the single edge 1–2 thick, as if it were the tree. The code used the number of the chosen option as an edge number. | A testing agent compared the picture with the text after answering, once by mouse and once by keyboard. | Chosen items are drawn as edges only on cards where the learner picks edges. | `app/tutorial.js`, `drawGraph()` |
| 5 |  | Bug. Adding a vertex in Make your own graph reset an unfinished game on Campus and moved Step by step back to step 1, although Campus had not changed. | Two testing agents: play Campus to 3 of 7, add a vertex in the editor, go back. | The other screens reload only when they show the learner's own graph. | `app/test-view.js`, `app/step-view.js`, listener for `own-graph-changed` |
| 6 |  | Missing check. A vertex could be dragged onto another one and hide it, although adding a vertex there was refused. | A testing agent dragged one vertex onto another with the mouse. | The vertex goes back to its old place and a message explains why. | `app/build-view.js`; `tests/own-graph.test.js`, "may not be moved onto another one" |
