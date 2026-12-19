import { Modal } from '@/components/ui/Modal';

const ROWS: { size: string; chest: string; waist: string; length: string }[] = [
  { size: 'XS', chest: '34–36', waist: '27–29', length: '26' },
  { size: 'S', chest: '36–38', waist: '29–31', length: '27' },
  { size: 'M', chest: '38–40', waist: '31–33', length: '28' },
  { size: 'L', chest: '40–42', waist: '33–35', length: '29' },
  { size: 'XL', chest: '42–44', waist: '35–37', length: '30' },
  { size: 'XXL', chest: '44–46', waist: '37–39', length: '31' },
];

export function SizeGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Size Guide" wide>
      <p className="text-sm leading-relaxed text-fog">
        Measurements are garment dimensions in inches. Between sizes? We recommend sizing
        up for a relaxed fit, down for a tailored one. <strong className="text-charcoal">FREE</strong>{' '}
        denotes a one-size article.
      </p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[11px] tracking-[0.14em] text-fog uppercase">
              <th className="py-3 pr-4 font-bold">Size</th>
              <th className="py-3 pr-4 font-bold">Chest</th>
              <th className="py-3 pr-4 font-bold">Waist</th>
              <th className="py-3 font-bold">Length</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.size} className="border-b border-line/70 last:border-0">
                <td className="py-3 pr-4 font-bold text-charcoal">{row.size}</td>
                <td className="py-3 pr-4">{row.chest}&Prime;</td>
                <td className="py-3 pr-4">{row.waist}&Prime;</td>
                <td className="py-3">{row.length}&Prime;</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-fog">
        Still unsure? Message us with your height and usual size — we will confirm the best
        fit before you order.
      </p>
    </Modal>
  );
}

export default SizeGuideModal;
