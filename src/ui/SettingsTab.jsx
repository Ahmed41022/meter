import AppearanceSection from "./settingsTab/AppearanceSection.jsx";
import DefaultsSection from "./settingsTab/DefaultsSection.jsx";
import CurrencySection from "./settingsTab/CurrencySection.jsx";
import CompaniesSection from "./settingsTab/CompaniesSection.jsx";
import SyncBackupSection from "./settingsTab/SyncBackupSection.jsx";

/**
 * The things you set once and rarely touch, gathered in one place instead of
 * scattered across the footer and the bottom of the Work tab. Each section is
 * its own small component in settingsTab/; this only lays them out.
 *
 * Not to be confused with settings/, which is a single PROJECT's settings.
 */
export default function SettingsTab({
  theme, onTheme, motion, onMotion, looks, look, onLook, icon, onIcon, overviewPeriod, onOverviewPeriod, sorts, onSort, companies, now, onSaveCompanyPayday,
  backupProps, sync, currency, dayEndsAt, onDayEndsAt, sessionBreakMin, onSessionBreakMin,
}) {
  return (
    <>
      <AppearanceSection theme={theme} onTheme={onTheme} looks={looks} look={look} onLook={onLook}
                         icon={icon} onIcon={onIcon} motion={motion} onMotion={onMotion} />
      <DefaultsSection overviewPeriod={overviewPeriod} onOverviewPeriod={onOverviewPeriod}
                       sorts={sorts} onSort={onSort} dayEndsAt={dayEndsAt} onDayEndsAt={onDayEndsAt}
                       sessionBreakMin={sessionBreakMin} onSessionBreakMin={onSessionBreakMin} />
      <CurrencySection {...currency} now={now} />
      <CompaniesSection companies={companies} now={now} onSave={onSaveCompanyPayday} />
      <SyncBackupSection {...backupProps}>{sync}</SyncBackupSection>
    </>
  );
}
