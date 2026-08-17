import { Lock, ShieldCheck, Archive, Info } from 'lucide-react';
import { Card, Banner, Table, THead, TBody, Tr, Th, Td, TableWrap } from '../components/Ui.jsx';
import { ROLES, PERMS, PERM_LABEL } from '../lib/reference.js';

const RETENTION = [
  ['Legal file — agreement, registry, KYC', 'Statutory period'],
  ['Payment ledger', '8 years'],
  ['Marketing profile — DOB, anniversary, occupation', 'Until consent withdrawn'],
  ['Statement archive', '7 years'],
  ['Activity and contact log', '3 years'],
  ['Exited owners — marketing fields', 'Purge on exit'],
];

const PERM_TONE = {
  yes: 'text-green-600 dark:text-green-400 font-bold',
  part: 'text-orange-600 dark:text-orange-400 font-medium',
  no: 'text-gray-300 dark:text-gray-600',
};

export default function AccessGovernance() {
  return (
    <>
      <Banner kind="info" icon={Info} className="mb-5">
        <b>This is the policy the User Master enforces.</b> A telecaller does not need to see every owner's
        payment position and unrealised gain — that is a leak and a poaching risk in a market where your own
        staff are the most likely people to take a list with them. The role matrix on the User Master is the
        live rule; this page is the policy behind it.
      </Banner>

      <Card title="Access matrix" icon={Lock} hint="nobody, at any level, can override the gate" pad={false} className="mb-5">
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>What</Th>
                {ROLES.map((r) => <Th key={r} className="text-[9px]">{r}</Th>)}
              </tr>
            </THead>
            <TBody>
              {PERMS.map(([l, p]) => (
                <Tr key={l}>
                  <Td className="font-medium text-gray-900 dark:text-white">{l}</Td>
                  {p.map((x, i) => {
                    const { cls, t } = PERM_LABEL[x];
                    return <Td key={i}><span className={`text-[11px] ${PERM_TONE[cls]}`}>{t}</span></Td>;
                  })}
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <Card title="DPDP obligations" icon={ShieldCheck}>
          <ul className="space-y-2.5 text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed list-disc pl-4 marker:text-gray-300 dark:marker:text-gray-600">
            <li><b>Purpose stated at capture.</b> Portfolio statements, launch invitations, service updates —
              named, not implied.</li>
            <li><b>Marketing consent separate from service consent.</b> Declining one must not silence the other.</li>
            <li><b>Withdrawal path on every message.</b> One tap, honoured within the same day.</li>
            <li><b>Children's data needs verifiable parental consent.</b> Ask whether a child's birthday
              greeting is worth the obligation it creates.</li>
            <li><b>Right to correction and erasure.</b> A customer can ask you to delete their profile. The
              ledger and legal file are retained under a statutory basis; the marketing profile is not.</li>
            <li><b>Breach notification.</b> You need a named person and a written procedure before you hold this
              much PII in one place.</li>
          </ul>
        </Card>

        <Card title="Retention" icon={Archive} pad={false}>
          <TableWrap>
            <Table>
              <TBody>
                {RETENTION.map(([what, how]) => (
                  <Tr key={what}>
                    <Td>{what}</Td>
                    <Td right><b className="text-gray-900 dark:text-white">{how}</b></Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
          <div className="px-4 sm:px-5 py-3.5 border-t border-gray-200 dark:border-gray-700">
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
              An exited owner keeps their legal and ledger record — you may need it — but their marketing
              profile is purged. That is both a DPDP obligation and the cleanest way to guarantee no statement
              ever reaches them by accident.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
