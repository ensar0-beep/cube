import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { Cubie, Face } from '../engine/cube';
import { CubeView } from './CubeView';

export interface Cube3DProps {
  setup?: string;
  onMove?: (m: string, v: CubeView) => void;
  onTap?: (c: Cubie, face: Face, v: CubeView) => void;
  turnByDrag?: boolean;
  locked?: boolean;
  speed?: number;
  className?: string;
  label?: string;
}
/** React sarmalayıcı: CubeView'i bir kez oluşturur; geri çağırmaları ref ile günceller. */
export const Cube3D = forwardRef<CubeView | null, Cube3DProps>(function Cube3D(p, ref) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<CubeView | null>(null);
  const cb = useRef(p); cb.current = p;
  // useLayoutEffect: görünüm, useImperativeHandle'dan önce oluşmalı (yoksa üst bileşenin ref'i null kalır)
  useLayoutEffect(() => {
    const v = new CubeView(host.current!, {
      onMove: (m, x) => cb.current.onMove?.(m, x),
      onTap: (c, f, x) => cb.current.onTap?.(c, f, x),
      turnByDrag: p.turnByDrag, locked: p.locked, label: p.label
    });
    view.current = v;
    if (p.setup) v.setState(p.setup);
    return () => { v.destroy(); view.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (view.current) { view.current.o.turnByDrag = p.turnByDrag; view.current.o.locked = p.locked; } }, [p.turnByDrag, p.locked]);
  useEffect(() => { if (view.current && p.speed) view.current.speed = p.speed; }, [p.speed]);
  useImperativeHandle(ref, () => view.current as CubeView, []);
  return <div ref={host} className={'cube3d ' + (p.className || '')} />;
});
