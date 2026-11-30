import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  displayValue?: boolean;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 42,
  width = 1.6,
  fontSize = 11,
  displayValue = true,
  className = '',
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !value.trim()) return;

    const trimmed = value.trim();
    const isEan13Candidate = /^\d{12,13}$/.test(trimmed);

    try {
      JsBarcode(el, trimmed, {
        format: isEan13Candidate ? 'EAN13' : 'CODE128',
        width,
        height,
        displayValue,
        fontSize,
        margin: 4,
        background: '#ffffff',
        lineColor: '#0f172a',
        font: 'IBM Plex Mono, monospace',
      });
    } catch {
      // Fallback to CODE128 if check digit in custom 13-digit input doesn't match EAN13
      try {
        JsBarcode(el, trimmed, {
          format: 'CODE128',
          width,
          height,
          displayValue,
          fontSize,
          margin: 4,
          background: '#ffffff',
          lineColor: '#0f172a',
          font: 'IBM Plex Mono, monospace',
        });
      } catch {
        // Ignore invalid input
      }
    }
  }, [value, height, width, fontSize, displayValue]);

  if (!value.trim()) {
    return (
      <div className="text-xs text-slate-400 font-mono-num py-2">
        لا يوجد باركود
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      className={`max-w-full h-auto ${className}`}
      aria-label={`باركود ${value}`}
    />
  );
}
