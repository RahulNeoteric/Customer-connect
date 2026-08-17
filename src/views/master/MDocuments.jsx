import { FolderOpen, AlertTriangle } from 'lucide-react';
import { Card, Banner, Table, TBody, Tr, Td, TableWrap } from '../../components/Ui.jsx';
import { Button } from '../../components/Form.jsx';
import { fmtD } from '../../lib/core.js';
import { docsFor } from '../../lib/derived.js';

export default function MDocuments({ c }) {
  const d = docsFor(c);
  const miss = d.filter((x) => !x.ok);

  return (
    <Card title="Document vault" icon={FolderOpen} hint={`${d.length - miss.length} of ${d.length} on file`} pad={false}>
      <TableWrap>
        <Table>
          <TBody>
            {d.map((x, i) => (
              <Tr key={i}>
                <Td>
                  <span className={`inline-block w-1.5 h-1.5 rounded-full mr-2.5 align-middle ${x.ok ? 'bg-green-500' : 'bg-red-500'}`} />
                  {x.n}
                </Td>
                <Td right className="tabular text-gray-500 dark:text-gray-400">
                  {x.d ? fmtD(x.d) : <span className="text-red-600 dark:text-red-400">not on file</span>}
                </Td>
                <Td right>
                  <Button size="sm" variant="ghost">{x.ok ? 'View' : 'Request'}</Button>
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </TableWrap>

      <div className="p-4 sm:p-5 border-t border-gray-200 dark:border-gray-700 space-y-3">
        {!!miss.length && (
          <Banner kind="warn" icon={AlertTriangle}>
            <b>{miss.length} document{miss.length > 1 ? 's' : ''} missing.</b> {miss.map((x) => x.n).join(', ')}.
          </Banner>
        )}
        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
          Customers want their own papers back more often than you would expect, and it is an honest reason
          for them to log in — unlike a live value dashboard, which becomes a price ticker they check weekly
          and which teaches them the market is flat in the two quarters it does not move.
        </p>
      </div>
    </Card>
  );
}
