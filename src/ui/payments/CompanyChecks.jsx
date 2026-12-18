import { checksOf } from "../../domain/checks.js";
import { STATUS } from "../../domain/payHistory.js";
import CheckForm from "./CheckForm.jsx";
import CheckHistory from "./CheckHistory.jsx";
import { summaryLine } from "./checkWords.js";

/** What an opened company card holds for checks: summary, the form, the history. */
export default function CompanyChecks({ company, ledger, pay, history, now, checking, onCheck, actions }) {
  const checks = checksOf(ledger, company.client);
  const line = summaryLine(checks);
  const paydays = history.filter((r) => r.client === company.client && !r.inferred
    && (r.status === STATUS.PAID || r.status === STATUS.CANCELLED));
  return (
    <div className="chk" data-checks={company.client}>
      {line && <div className="chk-summary">{line}</div>}
      {checking ? (
        <CheckForm company={company} pay={pay} history={history} ledger={ledger} projects={ledger.projects}
                   now={now} onCancel={() => onCheck(null)}
                   onSave={(fields) => { actions.saveCheck(fields); onCheck(null); }} />
      ) : (
        <div className="payact">
          <button type="button" className="btn primary" onClick={() => onCheck(company.client)}>Check a figure</button>
        </div>
      )}
      <CheckHistory checks={checks} paydays={paydays} onDelete={actions.deleteCheck} />
    </div>
  );
}
