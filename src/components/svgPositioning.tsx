import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type SvgBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type AnchorEdge = 'left' | 'right' | 'top' | 'bottom';
type AnchorTarget = string;

const ANCHOR_CANVAS_TARGET = 'canvas';

type AnchorConstraint = {
  to?: AnchorTarget;
  edge?: AnchorEdge;
  gap?: number;
};

type CenterConstraint = {
  to?: AnchorTarget;
  offset?: number;
};

export type PositionConstraints = {
  left?: number | AnchorConstraint;
  right?: number | AnchorConstraint;
  top?: number | AnchorConstraint;
  bottom?: number | AnchorConstraint;
  centerX?: number | CenterConstraint;
  centerY?: number | CenterConstraint;
};

const areBoxesEqual = (left?: SvgBox, right?: SvgBox) => {
  if (!left || !right) {
    return false;
  }

  return (
    left.x === right.x &&
    left.y === right.y &&
    left.width === right.width &&
    left.height === right.height
  );
};

const getEdgeCoordinate = (box: SvgBox, edge: AnchorEdge) => {
  switch (edge) {
    case 'left':
      return box.x;
    case 'right':
      return box.x + box.width;
    case 'top':
      return box.y;
    case 'bottom':
      return box.y + box.height;
  }
};

const getTargetBox = (boxes: Record<string, SvgBox>, canvas: SvgBox, target: AnchorTarget = ANCHOR_CANVAS_TARGET) =>
  target === ANCHOR_CANVAS_TARGET ? canvas : boxes[target];

const toAnchorConstraint = (value: number | AnchorConstraint | undefined, defaultEdge: AnchorEdge): AnchorConstraint | null => {
  if (value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return { to: ANCHOR_CANVAS_TARGET, edge: defaultEdge, gap: value };
  }

  const target = value.to ?? ANCHOR_CANVAS_TARGET;

  return {
    to: target,
    edge: value.edge ?? defaultEdge,
    gap: value.gap ?? 0,
  };
};

const toCenterConstraint = (value: number | CenterConstraint | undefined): CenterConstraint | null => {
  if (value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return { to: ANCHOR_CANVAS_TARGET, offset: value };
  }

  const target = value.to ?? ANCHOR_CANVAS_TARGET;

  return {
    to: target,
    offset: value.offset ?? 0,
  };
};

const collectConstraintTargets = (constraints: PositionConstraints) => {
  const targets = new Set<string>();
  const anchorKeys: Array<keyof PositionConstraints> = ['left', 'right', 'top', 'bottom', 'centerX', 'centerY'];

  for (const key of anchorKeys) {
    const value = constraints[key];

    if (value && typeof value === 'object' && 'to' in value) {
      const target = value.to;

      if (target && target !== ANCHOR_CANVAS_TARGET) {
        targets.add(target);
      }
    }
  }

  return [...targets];
};

const computeAxisTranslation = (
  box: SvgBox,
  boxes: Record<string, SvgBox>,
  canvas: SvgBox,
  primary: AnchorConstraint | null,
  secondary: AnchorConstraint | null,
  center: CenterConstraint | null,
  axis: 'x' | 'y',
): number => {
  const boxOrigin = axis === 'x' ? box.x : box.y;
  const boxSize = axis === 'x' ? box.width : box.height;

  if (primary) {
    const target = getTargetBox(boxes, canvas, primary.to);
    if (!target) {
      return 0;
    }
    const edge = primary.edge ?? (axis === 'x' ? 'left' : 'top');
    return getEdgeCoordinate(target, edge) + (primary.gap ?? 0) - boxOrigin;
  }

  if (secondary) {
    const target = getTargetBox(boxes, canvas, secondary.to);
    if (!target) {
      return 0;
    }
    const edge = secondary.edge ?? (axis === 'x' ? 'right' : 'bottom');
    return getEdgeCoordinate(target, edge) - (secondary.gap ?? 0) - (boxOrigin + boxSize);
  }

  if (center) {
    const target = getTargetBox(boxes, canvas, center.to);
    if (!target) {
      return 0;
    }
    const targetCenter = axis === 'x' ? target.x + target.width / 2 : target.y + target.height / 2;
    return targetCenter + (center.offset ?? 0) - (boxOrigin + boxSize / 2);
  }

  return 0;
};

const computeTranslation = (box: SvgBox, boxes: Record<string, SvgBox>, canvas: SvgBox, constraints: PositionConstraints) => {
  const left = toAnchorConstraint(constraints.left, 'left');
  const right = toAnchorConstraint(constraints.right, 'right');
  const top = toAnchorConstraint(constraints.top, 'top');
  const bottom = toAnchorConstraint(constraints.bottom, 'bottom');
  const centerX = toCenterConstraint(constraints.centerX);
  const centerY = toCenterConstraint(constraints.centerY);

  const translateX = computeAxisTranslation(box, boxes, canvas, left, right, centerX, 'x');
  const translateY = computeAxisTranslation(box, boxes, canvas, top, bottom, centerY, 'y');

  return { translateX, translateY };
};



type PositionedSvgElementProps = Readonly<{
  layout?: SvgLayoutBox;
  children: ReactNode;
  id: string;
  registerNode: (id: string, node: SVGGElement | null) => void;
}>;

type SvgLayoutBox = {
  local: SvgBox;
  resolved: SvgBox;
};

const areLayoutBoxesEqual = (left?: SvgLayoutBox, right?: SvgLayoutBox) => {
  if (!left || !right) {
    return false;
  }

  return areBoxesEqual(left.local, right.local) && areBoxesEqual(left.resolved, right.resolved);
};

function PositionedSvgElement({ layout, children, id, registerNode }: PositionedSvgElementProps) {
  const setNode = useCallback(
    (node: SVGGElement | null) => {
      registerNode(id, node);
    },
    [id, registerNode],
  );

  const translateX = layout ? layout.resolved.x - layout.local.x : 0;
  const translateY = layout ? layout.resolved.y - layout.local.y : 0;

  return (
    <g
      ref={setNode}
      visibility={layout ? 'visible' : 'hidden'}
      transform={`translate(${translateX} ${translateY})`}
    >
      {children}
    </g>
  );
}

const getTopologicalOrder = (
  ids: string[],
  dependencies: Map<string, string[]>,
  indegree: Map<string, number>,
) => {
  const dependents = new Map<string, string[]>(ids.map((id) => [id, []]));

  for (const [id, targets] of dependencies) {
    for (const target of targets) {
      dependents.get(target)?.push(id);
    }
  }

  const queue = ids.filter((id) => (indegree.get(id) ?? 0) === 0);
  const order: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift();
    if (!id) {
      break;
    }

    order.push(id);

    for (const dependentId of dependents.get(id) ?? []) {
      const nextIndegree = (indegree.get(dependentId) ?? 0) - 1;
      indegree.set(dependentId, nextIndegree);
      if (nextIndegree === 0) {
        queue.push(dependentId);
      }
    }
  }

  return order;
};

export function useSvgPositioner(width: number, height: number) {
  const [layout, setLayout] = useState<Record<string, SvgLayoutBox>>({});
  const nodesRef = useRef(new Map<string, SVGGElement | null>());
  const constraintsRef = useRef(new Map<string, PositionConstraints>());
  const canvas = useMemo(
    () => ({
      x: 0,
      y: 0,
      width,
      height,
    }),
    [height, width],
  );

  const registerNode = useCallback((id: string, node: SVGGElement | null) => {
    nodesRef.current.set(id, node);
  }, []);

  // 所有 anchor 在一次 layout effect 中测量，并按依赖拓扑顺序解析。
  // 这样 station-point 链不会再每轮只前进一站，也不会因单个盒子更新重跑全部子 effect。
  // 每次 commit 后统一测量；只有布局真正变化时才 setLayout。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const ids: string[] = [];
    const localBoxes: Record<string, SvgBox> = {};

    for (const [id, node] of nodesRef.current) {
      if (!node) {
        continue;
      }

      const box = node.getBBox();
      ids.push(id);
      localBoxes[id] = {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      };
    }

    const dependencies = new Map<string, string[]>();
    const indegree = new Map<string, number>();

    for (const id of ids) {
      indegree.set(id, 0);
    }

    for (const id of ids) {
      const targets = collectConstraintTargets(constraintsRef.current.get(id) ?? {}).filter((target) =>
        localBoxes[target] !== undefined,
      );

      dependencies.set(id, targets);
      indegree.set(id, targets.length);
    }

    const order = getTopologicalOrder(ids, dependencies, indegree);
    const resolvedBoxes: Record<string, SvgBox> = {};
    const nextLayout: Record<string, SvgLayoutBox> = {};

    for (const id of order) {
      const local = localBoxes[id];
      const constraints = constraintsRef.current.get(id) ?? {};
      const targets = dependencies.get(id) ?? [];

      if (!targets.every((target) => resolvedBoxes[target] !== undefined)) {
        continue;
      }

      const { translateX, translateY } = computeTranslation(local, resolvedBoxes, canvas, constraints);
      const resolved = {
        x: local.x + translateX,
        y: local.y + translateY,
        width: local.width,
        height: local.height,
      };

      resolvedBoxes[id] = resolved;
      nextLayout[id] = { local, resolved };
    }

    if (import.meta.env.DEV && order.length !== ids.length) {
      console.error('[svgPositioning] cyclic anchor dependencies; unresolved anchors stay hidden.');
    }

    setLayout((current) => {
      const currentIds = Object.keys(current);
      const nextIds = Object.keys(nextLayout);

      if (currentIds.length !== nextIds.length) {
        return nextLayout;
      }

      for (const id of nextIds) {
        if (!areLayoutBoxesEqual(current[id], nextLayout[id])) {
          return nextLayout;
        }
      }

      return current;
    });
  });

  const anchor = (id: string, element: ReactNode, constraints: PositionConstraints) => {
    constraintsRef.current.set(id, constraints);

    return (
      <PositionedSvgElement
        key={id}
        id={id}
        layout={layout[id]}
        registerNode={registerNode}
      >
        {element}
      </PositionedSvgElement>
    );
  };

  return { anchor };
}



