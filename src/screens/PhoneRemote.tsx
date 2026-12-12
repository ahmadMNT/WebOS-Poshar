/** Settings → Phone remote: the code that pairs a phone with this TV. */
import qrcode from 'qrcode-generator';
import { t } from '../i18n';
import { pairingLink, remoteAvailable, remoteName, turnRemoteOff, turnRemoteOn, useRemoteStatus } from '../remote/session';
import { Focusable } from '../ui/Focusable';

const DEFAULT_PORT = 8765;

function QrCode({ text }: { text: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) if (qr.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;
  }
  return (
    <svg class="qr" viewBox={`-3 -3 ${size + 6} ${size + 6}`}>
      <path d={path} />
    </svg>
  );
}

export function PhoneRemote() {
  const status = useRemoteStatus();
  const button = (label: string, onClick: () => void) => (
    <div class="chips" data-zone="remote">
      <Focusable class="chip" onClick={onClick}>{label}</Focusable>
    </div>
  );

  if (!remoteAvailable()) {
    return (
      <>
        <h3>{t('phoneRemote')}</h3>
        <p class="remote-note">{t('remoteUnavailable')}</p>
      </>
    );
  }
  if (!status.on) {
    return (
      <>
        <h3>{t('phoneRemote')}</h3>
        <p class="remote-note">{t('remoteExplain')}</p>
        {button(t('remoteOn'), turnRemoteOn)}
      </>
    );
  }
  const { found } = status;
  return (
    <>
      <h3>{t('remoteTitle')}</h3>
      {status.failed ? (
        <p class="remote-note">{t('remoteFailed')}</p>
      ) : !found ? (
        <p class="remote-note">{t('loading')}</p>
      ) : (
        <div class="remote-pair">
          <QrCode text={pairingLink(found, status.pairing.token, remoteName())} />
          <div>
            <ol>
              {(['remoteStep1', 'remoteStep2', 'remoteStep3'] as const).map((step, i) => (
                <li key={step}><b>{i + 1}</b>{t(step)}</li>
              ))}
            </ol>
            <div class="remote-manual">
              {t('remoteManual')}
              <br />
              {t('remoteAddress')} <strong>{found.port === DEFAULT_PORT ? found.address : `${found.address}:${found.port}`}</strong>
              {t('remoteCode')} <strong>{status.pairing.code}</strong>
            </div>
          </div>
        </div>
      )}
      {status.failed ? button(t('tryAgain'), turnRemoteOn) : button(t('remoteOff'), turnRemoteOff)}
    </>
  );
}
