import { useState } from 'react';
import { ShieldCheck, UserPlus, PenLine, Trash2, KeyRound, Check as CheckIcon, Lock, Copy } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Card, Badge, Banner, Empty, Table, THead, TBody, Tr, Th, Td, TableWrap,
} from '../components/Ui.jsx';
import {
  Field, Text, Select, Check, Drawer, FormGrid, Toolbar, Button, DangerButton, SearchInput,
} from '../components/Form.jsx';
import { fmtD, ENTITIES } from '../lib/core.js';
import { toast } from '../lib/alerts.js';
import {
  ROLES, roleLabel, VIEW_ACCESS, validateUser, hashPassword, passwordProblems, randomSalt, can,
} from '../lib/auth.js';

const BLANK = { name: '', email: '', mobile: '', role: 'CRM', designation: '', entities: [], active: true };

/* A readable temporary password rather than a random string somebody
   has to transcribe over the phone character by character. */
const tempPassword = () => {
  const w = ['neoteric', 'gwalior', 'connect', 'portfolio', 'garden', 'heritage'];
  const salt = randomSalt();
  return w[parseInt(salt.slice(0, 2), 16) % w.length] + '-' + salt.slice(0, 4) + parseInt(salt.slice(4, 6), 16) % 100;
};

const stripDraft = (d) => { const { newPassword, ...rest } = d; return rest; };

export default function UserMaster() {
  const { users, saveUser, deleteUser, user: me } = useApp();
  const [edit, setEdit] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState(null);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const mayEdit = can(me, 'editUsers');
  const activeAdmins = users.filter((u) => u.role === 'ADMIN' && u.active);

  const shown = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return u.name.toLowerCase().includes(s) || u.email.includes(s) || (u.designation || '').toLowerCase().includes(s);
  });

  const submit = async () => {
    const errs = validateUser(edit, users, edit.id);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    /* An admin cannot demote or deactivate the last active admin —
       that is how a system locks everybody out of itself. */
    if (edit.id && activeAdmins.length === 1 && activeAdmins[0].id === edit.id
        && (edit.role !== 'ADMIN' || !edit.active)) {
      setErrors({ role: 'This is the only active administrator. Promote somebody else first, or you will lock yourself out.' });
      return;
    }

    setBusy(true);
    try {
      if (edit.id) {
        if (edit.newPassword) {
          const problems = passwordProblems(edit.newPassword);
          if (problems.length) { setErrors({ newPassword: 'The password needs ' + problems.join(', ') + '.' }); return; }
          const { salt, hash, algo } = await hashPassword(edit.newPassword);
          saveUser({ ...stripDraft(edit), salt, hash, algo, mustChangePassword: true });
          setIssued({ name: edit.name, email: edit.email, password: edit.newPassword, reset: true });
        } else {
          saveUser(stripDraft(edit));
          toast('User updated');
        }
      } else {
        const pw = tempPassword();
        const { salt, hash, algo } = await hashPassword(pw);
        saveUser({ ...stripDraft(edit), salt, hash, algo, mustChangePassword: true });
        setIssued({ name: edit.name, email: edit.email, password: pw });
      }
      setEdit(null);
      setErrors({});
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!mayEdit && (
        <Banner kind="warn" icon={Lock} className="mb-4">
          You are signed in as <b>{roleLabel(me.role)}</b>. Only an administrator can create or change user
          accounts, so this screen is read-only for you.
        </Banner>
      )}

      <Banner kind="info" icon={ShieldCheck} className="mb-5">
        <b>Who can open what.</b> Every screen in the system checks the signed-in role before it renders, and
        the sidebar only shows what the role can reach. The role matrix below is not documentation — it is
        the rule the application actually enforces.
      </Banner>

      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email or designation" />
        <div className="w-48">
          <Select value={roleFilter} onChange={setRoleFilter} allowEmpty emptyLabel="All roles"
            placeholder="All roles" options={ROLES.map(([k, l]) => [k, l])} />
        </div>
        <span className="flex-1" />
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular">{shown.length} of {users.length}</span>
        {mayEdit && (
          <Button variant="primary" icon={UserPlus} onClick={() => { setEdit({ ...BLANK }); setErrors({}); }}>
            Add a user
          </Button>
        )}
      </Toolbar>

      <Card title="Users" hint={`${users.filter((u) => u.active).length} active`} icon={ShieldCheck} pad={false} className="mb-5">
        {!shown.length ? (
          <Empty title="No users match" icon={ShieldCheck}>Clear the filters, or add the first account.</Empty>
        ) : (
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Name</Th><Th>Email — sign-in name</Th><Th>Role</Th>
                  <Th className="hidden lg:table-cell">Entity access</Th>
                  <Th className="hidden md:table-cell">Last signed in</Th>
                  <Th>Status</Th><Th right>Actions</Th>
                </tr>
              </THead>
              <TBody>
                {shown.map((u) => (
                  <Tr key={u.id}>
                    <Td>
                      <div className="font-bold text-gray-900 dark:text-white">
                        {u.name}{u.id === me.id && <span className="text-[11px] font-normal text-gray-400 dark:text-gray-500"> · you</span>}
                      </div>
                      <div className="text-[11px] text-gray-400 dark:text-gray-500">{u.designation || u.id}</div>
                    </Td>
                    <Td>
                      {u.email}
                      {u.mobile && <div className="text-[11px] text-gray-400 dark:text-gray-500">{u.mobile}</div>}
                    </Td>
                    <Td><Badge tone={u.role === 'ADMIN' ? 'purple' : 'neutral'}>{roleLabel(u.role)}</Badge></Td>
                    <Td className="hidden lg:table-cell text-gray-500 dark:text-gray-400">
                      {u.entities && u.entities.length ? u.entities.join(', ') : 'All entities'}
                    </Td>
                    <Td className="hidden md:table-cell text-gray-500 dark:text-gray-400 tabular">
                      {u.lastLogin ? fmtD(u.lastLogin) : 'never'}
                    </Td>
                    <Td>
                      {!u.active ? <Badge tone="neutral">Inactive</Badge>
                        : u.mustChangePassword ? <Badge tone="pending">Password not set</Badge>
                        : <Badge tone="success">Active</Badge>}
                      {u.algo === 'fallback' && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1"
                             title="crypto.subtle was unavailable when this password was set">
                          weak hash — reset it
                        </div>
                      )}
                    </Td>
                    <Td right>
                      {mayEdit && (
                        <div className="flex gap-1.5 justify-end">
                          <Button size="sm" variant="ghost" icon={PenLine}
                            onClick={() => { setEdit({ ...u, entities: u.entities || [] }); setErrors({}); }}>Edit</Button>
                          {u.id !== me.id && (
                            <DangerButton icon={Trash2} title={`Delete ${u.name}?`}
                              text="They lose access immediately. Records they created are unaffected."
                              onConfirm={() => deleteUser(u.id)}>Delete</DangerButton>
                          )}
                        </div>
                      )}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
      </Card>

      <Card title="Role matrix" hint="what the application enforces on every render" icon={Lock} pad={false}>
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <Th>Screen</Th>
                {ROLES.map(([k]) => <Th key={k} right className="text-[9px]">{k}</Th>)}
              </tr>
            </THead>
            <TBody>
              {Object.entries(VIEW_ACCESS).map(([viewKey, allowed]) => (
                <Tr key={viewKey}>
                  <Td>
                    <code className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">{viewKey}</code>
                  </Td>
                  {ROLES.map(([k]) => (
                    <Td key={k} right>
                      {allowed.includes(k)
                        ? <CheckIcon className="w-3.5 h-3.5 text-green-500 inline" />
                        : <span className="text-gray-300 dark:text-gray-600">·</span>}
                    </Td>
                  ))}
                </Tr>
              ))}
            </TBody>
          </Table>
        </TableWrap>
        <div className="px-4 sm:px-5 py-4 border-t border-gray-200 dark:border-gray-700 space-y-1.5">
          {ROLES.map(([k, l, d]) => (
            <p key={k} className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
              <b className="text-gray-700 dark:text-gray-300">{l}</b> — {d}
            </p>
          ))}
        </div>
      </Card>

      {edit && (
        <Drawer
          title={edit.id ? 'Edit user' : 'Add a user'}
          subtitle={edit.id ? edit.email : 'A temporary password is generated and shown once.'}
          icon={edit.id ? PenLine : UserPlus}
          onClose={() => setEdit(null)}
          footer={
            <>
              <Button variant="primary" onClick={submit} disabled={busy}>
                {busy ? 'Saving…' : edit.id ? 'Save changes' : 'Create user'}
              </Button>
              <Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button>
            </>
          }
        >
          <FormGrid cols={2}>
            <Field label="Full name" error={errors.name} req>
              <Text value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={!!errors.name} />
            </Field>
            <Field label="Email — this is the sign-in name" error={errors.email} req>
              <Text type="email" value={edit.email} onChange={(v) => setEdit({ ...edit, email: v })} error={!!errors.email} />
            </Field>
            <Field label="Mobile" error={errors.mobile}>
              <Text value={edit.mobile} onChange={(v) => setEdit({ ...edit, mobile: v })} error={!!errors.mobile} />
            </Field>
            <Field label="Designation">
              <Text value={edit.designation} onChange={(v) => setEdit({ ...edit, designation: v })} />
            </Field>
            <Field label="Role" error={errors.role} req hint={(ROLES.find((r) => r[0] === edit.role) || [])[2]}>
              <Select value={edit.role} onChange={(v) => setEdit({ ...edit, role: v })}
                options={ROLES.map(([k, l]) => [k, l])} allowEmpty={false} error={!!errors.role} />
            </Field>
            <Field label="Account status">
              <Check checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Active — may sign in" />
            </Field>
          </FormGrid>

          <Field label="Entity access" hint="Leave every box clear for access to all entities.">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {ENTITIES.map((e) => (
                <Check
                  key={e}
                  checked={(edit.entities || []).includes(e)}
                  onChange={(on) => setEdit({
                    ...edit,
                    entities: on ? [...(edit.entities || []), e] : (edit.entities || []).filter((x) => x !== e),
                  })}
                  label={e}
                />
              ))}
              {!ENTITIES.length && <span className="text-[11px] text-gray-400 dark:text-gray-500">No entities yet — add a project first.</span>}
            </div>
          </Field>

          {edit.id && (
            <Field
              label="Reset password"
              error={errors.newPassword}
              hint="Leave blank to keep the current password. Setting one here forces the user to change it at their next sign-in."
            >
              <Text value={edit.newPassword || ''} onChange={(v) => setEdit({ ...edit, newPassword: v })} error={!!errors.newPassword} />
            </Field>
          )}
        </Drawer>
      )}

      {issued && (
        <Drawer
          title={issued.reset ? 'Password reset' : 'User created'}
          subtitle="This is shown once. Copy it before closing."
          icon={KeyRound}
          size="sm"
          onClose={() => setIssued(null)}
          footer={<Button variant="primary" onClick={() => setIssued(null)}>Done</Button>}
        >
          <div className="bg-gray-50 dark:bg-gray-900/40 p-4 rounded-lg border border-gray-200 dark:border-gray-700 space-y-3">
            <div>
              <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1">Name</p>
              <p className="text-[13px] font-bold text-gray-800 dark:text-gray-100">{issued.name}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1">Sign-in email</p>
              <p className="text-[13px] font-bold text-gray-800 dark:text-gray-100">{issued.email}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1">Temporary password</p>
              <div className="flex items-center gap-2">
                <code className="text-base font-bold theme-text">{issued.password}</code>
                <Button size="sm" variant="ghost" icon={Copy}
                  onClick={() => { navigator.clipboard?.writeText(issued.password); toast('Copied'); }}>Copy</Button>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
            Give this to them directly. They will be asked to set their own password the first time they sign
            in, and this one stops working at that point.
          </p>
        </Drawer>
      )}
    </>
  );
}
