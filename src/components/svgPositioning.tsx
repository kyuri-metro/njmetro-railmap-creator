import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export const SVG_LAYOUT_DIAGNOSTIC_EVENT = 'njmetro:svg-layout-diagnostic';

export type SvgLayoutDiagnostic = Readonly<{
  kind: 'cycle' | 'missing-target';
  message: string;
  ids: string[];
}>;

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

const getTargetBox = (
  boxes: Record<string, SvgBox>,
  canvas: SvgBox,
  target: string,
): SvgBox => (target === ANCHOR_CANVAS_TARGET ? canvas : boxes[target]!);

type ResolvedAnchorConstraint = {
  to: string;
  edge: AnchorEdge;
  gap: number;
};

type ResolvedCenterConstraint = {
  to: string;
  offset: number;
};

const toAnchorConstraint = (
  value: number | AnchorConstraint | undefined,
  defaultEdge: AnchorEdge,
): ResolvedAnchorConstraint | null => {
  if (value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return { to: ANCHOR_CANVAS_TARGET, edge: defaultEdge, gap: value };
  }

  return {
    to: value.to ?? ANCHOR_CANVAS_TARGET,
    edge: value.edge ?? defaultEdge,
    gap: value.gap ?? 0,
  };
};

const toCenterConstraint = (
  value: number | CenterConstraint | undefined,
): ResolvedCenterConstraint | null => {
  if (value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return { to: ANCHOR_CANVAS_TARGET, offset: value };
  }

  return {
    to: value.to ?? ANCHOR_CANVAS_TARGET,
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
  primary: ResolvedAnchorConstraint | null,
  secondary: ResolvedAnchorConstraint | null,
  center: ResolvedCenterConstraint | null,
  axis: 'x' | 'y',
): number => {
  const boxOrigin = axis === 'x' ? box.x : box.y;
  const boxSize = axis === 'x' ? box.width : box.height;

  if (primary) {
    return getEdgeCoordinate(getTargetBox(boxes, canvas, primary.to), primary.edge) + primary.gap - boxOrigin;
  }

  if (secondary) {
    return (
      getEdgeCoordinate(getTargetBox(boxes, canvas, secondary.to), secondary.edge) -
      secondary.gap -
      (boxOrigin + boxSize)
    );
  }

  if (center) {
    const target = getTargetBox(boxes, canvas, center.to);
    const targetCenter = axis === 'x' ? target.x + target.width / 2 : target.y + target.height / 2;
    return targetCenter + center.offset - (boxOrigin + boxSize / 2);
  }

  return 0;
};

const computeTranslation = (
  box: SvgBox,
  boxes: Record<string, SvgBox>,
  canvas: SvgBox,
  constraints: PositionConstraints,
) => {
  const translateX = computeAxisTranslation(
    box,
    boxes,
    canvas,
    toAnchorConstraint(constraints.left, 'left'),
    toAnchorConstraint(constraints.right, 'right'),
    toCenterConstraint(constraints.centerX),
    'x',
  );
  const translateY = computeAxisTranslation(
    box,
    boxes,
    canvas,
    toAnchorConstraint(constraints.top, 'top'),
    toAnchorConstraint(constraints.bottom, 'bottom'),
    toCenterConstraint(constraints.centerY),
    'y',
  );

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

const getTopologicalOrder = (ids: string[], dependencies: Map<string, string[]>) => {
  const indegree = new Map<string, number>(ids.map((id) => [id, 0]));
  const dependents = new Map<string, string[]>(ids.map((id) => [id, []]));

  for (const [id, targets] of dependencies) {
    for (const target of targets) {
      dependents.get(target)!.push(id);
      indegree.set(id, (indegree.get(id) ?? 0) + 1);
    }
  }

  const queue = ids.filter((id) => indegree.get(id) === 0);
  const order: string[] = [];

  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head];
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

export function useSvgPositioner(width: number, height: number, layoutKey: unknown) {
  const [layout, setLayout] = useState<Record<string, SvgLayoutBox>>({});
  const nodesRef = useRef(new Map<string, SVGGElement | null>());
  const constraintsRef = useRef(new Map<string, PositionConstraints>());
  const reportedRef = useRef(new Set<string>());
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

  const reportDiagnostic = useCallback((diagnostic: SvgLayoutDiagnostic) => {
    const key = [diagnostic.kind, ...diagnostic.ids.slice().sort()].join('|');

    if (reportedRef.current.has(key)) {
      return;
    }

    reportedRef.current.add(key);
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent<SvgLayoutDiagnostic>(SVG_LAYOUT_DIAGNOSTIC_EVENT, {
          detail: diagnostic,
        }),
      );
    }, 0);
  }, []);

  // 所有 anchor 在一次 layout effect 中测量，并按依赖拓扑顺序解析。
  // layoutKey 由调用方提供，只会随内容/画布变化，显示尺寸变化不会触发重测。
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
    const missingByAnchor = new Map<string, string[]>();

    for (const id of ids) {
      const targets = collectConstraintTargets(constraintsRef.current.get(id) ?? {});
      const missing = targets.filter((target) => localBoxes[target] === undefined);

      if (missing.length > 0) {
        missingByAnchor.set(id, missing);
      }

      dependencies.set(id, targets.filter((target) => localBoxes[target] !== undefined));
    }

    const order = getTopologicalOrder(ids, dependencies);
    const resolvedBoxes: Record<string, SvgBox> = {};
    const nextLayout: Record<string, SvgLayoutBox> = {};

    for (const id of order) {
      if (missingByAnchor.has(id)) {
        continue;
      }

      const targets = dependencies.get(id) ?? [];

      // 缺失 target 的下游锚点也不能解析；保留这一条真实运行态保护。
      if (targets.some((target) => resolvedBoxes[target] === undefined)) {
        continue;
      }

      const local = localBoxes[id];
      const { translateX, translateY } = computeTranslation(
        local,
        resolvedBoxes,
        canvas,
        constraintsRef.current.get(id) ?? {},
      );
      const resolved = {
        x: local.x + translateX,
        y: local.y + translateY,
        width: local.width,
        height: local.height,
      };

      resolvedBoxes[id] = resolved;
      nextLayout[id] = { local, resolved };
    }

    if (missingByAnchor.size > 0) {
      const pairs = [...missingByAnchor].flatMap(([anchor, targets]) =>
        targets.map((target) => anchor + ' -> ' + target),
      );
      reportDiagnostic({
        kind: 'missing-target',
        ids: [...missingByAnchor.keys()],
        message: '吊板布局引用了不存在的元素：' + pairs.join('；'),
      });
    }

    const cyclicIds = ids.filter((id) => !order.includes(id));
    if (cyclicIds.length > 0) {
      reportDiagnostic({
        kind: 'cycle',
        ids: cyclicIds,
        message: '吊板布局存在循环依赖：' + cyclicIds.join(', '),
      });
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
  }, [canvas, layoutKey, reportDiagnostic]);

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



