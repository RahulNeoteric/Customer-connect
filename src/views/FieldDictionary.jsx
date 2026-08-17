import { Fragment } from 'react';
import { BookMarked } from 'lucide-react';
import { Card, Badge, Table, THead, TBody, Tr, Th, Td, TableWrap } from '../components/Ui.jsx';
import { DICT } from '../lib/reference.js';

const reqBadge = (req) =>
  req === 'Yes' ? <Badge tone="blocked">yes</Badge>
  : req === 'Cond.' ? <Badge tone="pending">cond</Badge>
  : <Badge tone="neutral">{req}</Badge>;

export default function FieldDictionary() {
  const total = DICT.reduce((s, d) => s + d[1].length, 0);

  return (
    <Card title="Field dictionary" icon={BookMarked} hint={`${total} fields across ${DICT.length} layers`} pad={false}>
      <div className="px-4 sm:px-5 pt-4">
        <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed">
          Columns: what it is called in the database, what the screen calls it, where the value comes from,
          and who is accountable for capturing it. <b>Capture owner</b> is the column that matters — a field
          with no named owner never gets filled.
        </p>
      </div>
      <TableWrap className="mt-3">
        <Table>
          <THead>
            <tr>
              <Th>Field</Th><Th>On screen</Th><Th className="hidden lg:table-cell">Type</Th>
              <Th className="hidden lg:table-cell">Source</Th><Th>Capture owner</Th>
              <Th>Req.</Th><Th className="hidden xl:table-cell">Note</Th>
            </tr>
          </THead>
          <TBody>
            {DICT.map(([layer, fields]) => (
              <Fragment key={layer}>
                <Tr className="bg-gray-50 dark:bg-gray-900/40">
                  <Td colSpan={7} className="font-bold text-[10px] uppercase tracking-widest text-gray-500 dark:text-gray-400">
                    {layer}
                  </Td>
                </Tr>
                {fields.map(([f, l, t, src, own, req, pii, note]) => (
                  <Tr key={f}>
                    <Td>
                      <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{f}</code>
                      {pii && <span className="ml-1.5 text-[9px] font-bold text-red-500">PII</span>}
                    </Td>
                    <Td>{l}</Td>
                    <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">{t}</Td>
                    <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">{src}</Td>
                    <Td><b className="text-gray-900 dark:text-white">{own}</b></Td>
                    <Td>{reqBadge(req)}</Td>
                    <Td className="hidden xl:table-cell text-[11px] text-gray-500 dark:text-gray-400 max-w-[260px]">{note}</Td>
                  </Tr>
                ))}
              </Fragment>
            ))}
          </TBody>
        </Table>
      </TableWrap>
    </Card>
  );
}
