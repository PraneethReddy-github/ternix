import { Section, Row, ToggleSetting, SelectSetting, TextSetting, NumberSetting } from './SettingControls'

export function GeneralSettings() {
  return (
    <div>
      <Section title="General">
        <Row label="Default shell" hint="For new local tabs (blank = system default)">
          <TextSetting k="general.defaultShell" placeholder="/bin/zsh, powershell.exe…" />
        </Row>
        <Row label="Startup behavior">
          <SelectSetting
            k="general.startupBehavior"
            options={[
              { value: 'blank', label: 'Open blank' },
              { value: 'reopen', label: 'Reopen last sessions' },
              { value: 'picker', label: 'Show session picker' }
            ]}
          />
        </Row>
        <Row label="Default protocol for New Tab">
          <SelectSetting k="general.newTabProtocol" options={[{ value: 'local', label: 'Local shell' }, { value: 'ssh', label: 'SSH (launcher)' }]} />
        </Row>
        <Row label="Confirm before closing with active sessions">
          <ToggleSetting k="general.confirmCloseActive" />
        </Row>
      </Section>
      <Section title="Reconnect">
        <Row label="Auto-reconnect on disconnect" hint="When a remote session drops without you ending it, wait for the host and log back in">
          <ToggleSetting k="general.autoReconnect" />
        </Row>
        <Row label="Keep trying for (minutes)" hint="Then stop and leave Ctrl+R to reconnect">
          <NumberSetting k="general.autoReconnectMinutes" min={1} max={60} />
        </Row>
      </Section>
    </div>
  )
}
