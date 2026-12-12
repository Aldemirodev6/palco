import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, XCircle } from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';

const outcomes = {
  VALID: { text: 'Ingresso válido. Entrada registada.', Icon: CheckCircle2, color: 'text-success' },
  ALREADY_USED: { text: 'Este ingresso já foi utilizado.', Icon: XCircle, color: 'text-danger' },
  CANCELLED: { text: 'Este ingresso foi cancelado.', Icon: XCircle, color: 'text-danger' },
  WRONG_SESSION: { text: 'O ingresso pertence a outra sessão.', Icon: XCircle, color: 'text-danger' },
  INVALID_SIGNATURE: { text: 'Código QR inválido.', Icon: XCircle, color: 'text-danger' },
  NOT_FOUND: { text: 'Ingresso não encontrado.', Icon: XCircle, color: 'text-danger' },
};

export default function ScannerPage() {
  const { data, loading, error } = useFetch(() => api.get('/validation/sessions').then((r) => r.data.sessions), []);
  const [sessionId, setSessionId] = useState('');
  const [token, setToken] = useState('');
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [camera, setCamera] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    let active = true;
    let timer;
    async function start() {
      if (!camera || !sessionId) return;
      if (!('BarcodeDetector' in window)) { setMessage('Este navegador não suporta leitura QR pela câmara. Introduza o código manualmente.'); setCamera(false); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        timer = setInterval(async () => {
          if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes[0]?.rawValue) { setToken(codes[0].rawValue); setCamera(false); }
          } catch { /* a leitura seguinte pode funcionar */ }
        }, 600);
      } catch { setMessage('Não foi possível aceder à câmara. Verifique as permissões do navegador.'); setCamera(false); }
    }
    start();
    return () => { active = false; clearInterval(timer); streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; };
  }, [camera, sessionId]);

  async function scan(value = token) {
    setMessage(''); setResult(null);
    if (!sessionId || !value.trim()) { setMessage('Escolha uma sessão e introduza ou leia o código do ingresso.'); return; }
    try {
      const { data: response } = await api.post(`/validation/sessions/${sessionId}/scan`, { token: value.trim(), device: navigator.userAgent.slice(0, 120) });
      setResult(response);
      setToken('');
    } catch (err) { setMessage(getErrorMessage(err)); }
  }
  const outcome = result && outcomes[result.result];
  const ResultIcon = outcome?.Icon;
  return <div className="mx-auto max-w-2xl space-y-5">
    <PageHeader title="Scanner de ingressos" description="Leia o QR pela câmara ou introduza o token manualmente." />
    <QueryState loading={loading} error={error}>
      <Card className="space-y-4 p-5">
        <label htmlFor="session" className="block text-sm font-medium">Sessão</label>
        <select id="session" value={sessionId} onChange={(e) => { setSessionId(e.target.value); setResult(null); }} className="min-h-11 w-full rounded-lg border border-border bg-bg px-3">
          <option value="">Escolher sessão…</option>
          {data?.map((session) => <option key={session.id} value={session.id}>{session.event.title} · {new Date(session.startsAt).toLocaleString()}</option>)}
        </select>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!sessionId} onClick={() => setCamera((v) => !v)}>{camera ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}{camera ? 'Parar câmara' : 'Abrir câmara'}</Button>
        </div>
        {camera && <video ref={videoRef} className="max-h-80 w-full rounded-xl bg-black object-cover" muted playsInline aria-label="Câmara para leitura de QR" />}
        <label htmlFor="token" className="block text-sm font-medium">Token do ingresso</label>
        <textarea id="token" value={token} onChange={(e) => setToken(e.target.value)} rows={3} className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-sm" placeholder="Cole aqui o token QR" />
        <Button disabled={!sessionId || !token.trim()} onClick={() => scan()}>Validar ingresso</Button>
        {message && <Alert tone="error">{message}</Alert>}
        {outcome && <div role="status" className="rounded-xl border border-border p-5"><ResultIcon className={`h-8 w-8 ${outcome.color}`} aria-hidden="true" /><h2 className={`mt-2 text-lg font-bold ${outcome.color}`}>{outcome.text}</h2>{result.ticket && <p className="mt-1 text-sm">{result.ticket.event} · {result.ticket.holderName ?? 'Titular não indicado'} · {result.ticket.seat ? `Fila ${result.ticket.seat.row}, lugar ${result.ticket.seat.number}` : 'Lotação livre'} · {result.ticket.code}</p>}</div>}
      </Card>
    </QueryState>
  </div>;
}
