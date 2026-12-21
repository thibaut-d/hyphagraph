import type { Question } from './model';
import { participants, type GraphNode, type Projection, type Rect } from './projection';

interface Envelope {
  id: string;
  members: GraphNode[];
  branch?: number;
}

// This layout fits one shared choice with up to two independent attachments.
// Check the actual assertion roles so an unrelated branch can never borrow a contour.
export function sharedChoice(q: Question, graph: Projection) {
  const conditions = graph.nodes.filter((n) => n.column === 0);
  const options = graph.nodes.filter((n) => n.column === 2);
  const attachments = graph.nodes.filter((n) => n.column === 3);
  const root = q.assertions[0].id;
  if (
    q.operator !== 'and' ||
    q.junction !== 'or' ||
    conditions.length !== 2 ||
    options.length !== 2 ||
    !q.branches.every((b) => b.id === root && b.detail && b.detail.id !== root)
  )
    return;
  const groups: Envelope[] = [{ id: root, members: [...conditions, ...options] }];
  for (const attachment of attachments) {
    const link = graph.links.find(
      (l) => l.to === attachment.id && l.assertion === attachment.assertion,
    );
    const branch = options.findIndex((n) => n.id === link?.from);
    if (branch < 0 || groups.some((g) => g.branch === branch || g.id === attachment.assertion))
      return;
    groups.push({ id: attachment.assertion, branch, members: [options[branch], attachment] });
  }
  for (const g of groups) {
    const roles = participants(q, g.id);
    if (
      roles.length !== g.members.length ||
      roles.some((term) => !g.members.some((n) => n.name === term.name && n.role === term.role))
    )
      return;
  }
  return { conditions, options, groups };
}
export type SharedChoice = NonNullable<ReturnType<typeof sharedChoice>>;

// The control points stay inside the outer rectangle. The sides bend inward
// within the reserved horizontal padding, clear of the participant tiles.
function outline({ x, y, width, height }: Rect) {
  const right = x + width,
    bottom = y + height;
  return [
    `M${x + 34} ${y + 4}`,
    `C${x + width * 0.34} ${y} ${x + width * 0.65} ${y + 12} ${right - 32} ${y + 4}`,
    `Q${right} ${y + 1} ${right - 1} ${y + 36}`,
    `C${right - 2} ${y + height * 0.32} ${right - 10} ${y + height * 0.42} ${right - 5} ${y + height * 0.6}`,
    `C${right - 2} ${y + height * 0.73} ${right} ${bottom - 54} ${right - 1} ${bottom - 32}`,
    `Q${right - 2} ${bottom - 2} ${right - 33} ${bottom - 4}`,
    `C${x + width * 0.62} ${bottom - 12} ${x + width * 0.33} ${bottom} ${x + 34} ${bottom - 3}`,
    `Q${x} ${bottom - 4} ${x + 2} ${bottom - 35}`,
    `C${x + 3} ${y + height * 0.73} ${x + 10} ${y + height * 0.49} ${x + 4} ${y + height * 0.34}`,
    `Q${x} ${y + height * 0.22} ${x + 2} ${y + 34}`,
    `Q${x + 3} ${y + 7} ${x + 34} ${y + 4}Z`,
  ].join(' ');
}

export function outlinesFor(choice: SharedChoice, tiles: Map<string, Rect>) {
  const paths: string[] = [];
  for (const group of choice.groups) {
    const members = group.members.map((n) => tiles.get(n.id));
    if (!members.every((rect): rect is Rect => !!rect && rect.width > 0 && rect.height > 0)) return;
    const inset = group.branch === undefined ? 25 : 12;
    const x = Math.min(...members.map((n) => n.x)) - inset;
    const y = Math.min(...members.map((n) => n.y)) - (group.branch === undefined ? 30 : 21);
    const right = Math.max(...members.map((n) => n.x + n.width)) + inset;
    const bottom =
      Math.max(...members.map((n) => n.y + n.height)) + (group.branch === undefined ? 23 : 31);
    for (const [id, n] of tiles) {
      if (group.members.some((m) => m.id === id)) continue;
      if (n.x + n.width >= x && n.x <= right && n.y + n.height >= y && n.y <= bottom) return;
    }
    paths.push(outline({ x, y, width: right - x, height: bottom - y }));
  }
  return paths;
}
