import JsBarcode from 'jsbarcode';
import { useEffect, useRef, useState } from 'react';
import type { Barcode } from '../../shared/types';

export function BarcodeView({ barcode }: { barcode: Barcode }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      JsBarcode(svgRef.current, barcode.text, {
        format: barcode.format, displayValue: true, height: 90, width: 2, margin: 12, background: '#fff', lineColor: '#000',
      });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [barcode.text, barcode.format]);

  return (
    <div className="barcode">
      <svg ref={svgRef} style={failed ? { display: 'none' } : undefined} />
      {failed && <p className="barcode-text">{barcode.text}<br /><span className="error small">無法產生條碼</span></p>}
    </div>
  );
}
