import { useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from './context/AppContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import { Banner } from './components/Ui.jsx';
import { canView } from './lib/auth.js';

import SignIn from './views/SignIn.jsx';
import CommandCentre from './views/CommandCentre.jsx';
import OwnerBase from './views/OwnerBase.jsx';
import CustomerMaster from './views/CustomerMaster.jsx';
import TriggerCalendar from './views/TriggerCalendar.jsx';
import AfterSalesRegister from './views/AfterSalesRegister.jsx';
import ResaleLeasing from './views/ResaleLeasing.jsx';
import ReferralTree from './views/ReferralTree.jsx';
import PortfolioStatement from './views/PortfolioStatement.jsx';
import SendLog from './views/SendLog.jsx';
import DataImport from './views/DataImport.jsx';
import Intake from './views/Intake.jsx';
import ValuationRegister from './views/ValuationRegister.jsx';
import ExitRegister from './views/ExitRegister.jsx';
import ProjectMaster from './views/ProjectMaster.jsx';
import AfterSalesMaster from './views/AfterSalesMaster.jsx';
import UserMaster from './views/UserMaster.jsx';
import ScoringEngine from './views/ScoringEngine.jsx';
import FieldDictionary from './views/FieldDictionary.jsx';
import AccessGovernance from './views/AccessGovernance.jsx';

const META = {
  command: ['Command centre', 'Who is ready to re-invest, who must not be touched, and what the base is worth today.'],
  base: ['Owner base', 'Every owner across all entities, scored and segmented. Click a row to open the customer master.'],
  master: ['Customer master', 'The full record. Everything the system knows about one owner, and every rule it applies to them.'],
  triggers: ['Trigger calendar', 'Dated reasons to make contact over the next 90 days. Blocked owners are stripped out automatically.'],
  aftersales: ['After-sales register', 'Every complaint mapped to a category, its ageing against SLA, and who owns the fix.'],
  resale: ['Resale & leasing', 'Owners who want to sell or let, the agency handling it, and the brokerage at stake.'],
  referrals: ['Referral tree', 'Which owners are actually generating your organic pipeline, and what that pipeline is worth.'],
  statement: ['Portfolio statement', 'The one page you send every owner. Loyalty product, data capture and re-investment pitch in one sheet.'],
  sendlog: ['Statement send log', 'Every statement ever sent, what it produced, and what it cost you in disputes.'],
  dataio: ['Import & templates', 'Download a template, fill it in Excel, upload it. Rejected rows come back with reasons.'],
  intake: ['Exceptions queue', 'Records already in the base that do not stand up, with the team that owns the fix.'],
  valuation: ['Valuation register', 'The signed monthly note behind every gain figure.'],
  exits: ['Exit register', 'Owners who sold without you. The running cost of not having a resale desk.'],
  mproject: ['Project master', 'Every project, its entity, and the valuation note that prices every unit inside it.'],
  mcategory: ['After-sales master', 'The complaint categories customers map to, their SLAs, and the accountable team.'],
  muser: ['User master', 'Who can sign in, what role they hold, and exactly which screens that role can open.'],
  engine: ['Scoring engine', 'Move the weights and watch the segments redraw. Nothing here is a black box.'],
  dict: ['Field dictionary', 'Every field the system reads or writes, with the person accountable for capturing it.'],
  access: ['Access & governance', 'Who sees what, what is PII, how long it is kept, and what a customer can ask you to delete.'],
};

const VIEWS = {
  command: CommandCentre, base: OwnerBase, master: CustomerMaster, triggers: TriggerCalendar,
  aftersales: AfterSalesRegister, resale: ResaleLeasing, referrals: ReferralTree,
  statement: PortfolioStatement, sendlog: SendLog, dataio: DataImport, intake: Intake,
  valuation: ValuationRegister, exits: ExitRegister, mproject: ProjectMaster,
  mcategory: AfterSalesMaster, muser: UserMaster, engine: ScoringEngine,
  dict: FieldDictionary, access: AccessGovernance,
};

export default function App() {
  const { view, user, saveError } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  if (!user) return <SignIn />;

  const [title, description] = META[view] || META.command;
  const View = VIEWS[view] || CommandCentre;
  const allowed = canView(user, view);

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header title={title} description={description} onOpenMobile={() => setMobileOpen(true)} />

        <main className="flex-1 min-w-0 px-4 sm:px-6 py-5 sm:py-6 max-w-[1600px] w-full">
          {saveError && (
            <Banner kind="block" className="mb-4">
              <b>Changes are not being saved.</b> {saveError}
            </Banner>
          )}

          {/* the sidebar hides what a role cannot reach; this is the
              second lock, so a stale view in state cannot render */}
          {allowed ? <View /> : (
            <Banner kind="block" icon={Lock}>
              <b>Not available to your role.</b> You are signed in as {user.role}. Choose another screen from the sidebar.
            </Banner>
          )}
        </main>
      </div>
    </div>
  );
}
