/**
 * T-2.14, lot 3 — l'écran des épreuves demande au service l'émission d'une
 * épreuve pour une version brouillon, et en suit l'issue.
 *
 * Même conduite que la validation par le service (B5) : la demande part dans
 * la file, l'écran dit où elle en est, et au-delà de l'attente il le dit
 * aussi, la demande restant en file. L'épreuve émise, le site est relu : la
 * version passée en revue y entre par la base, jamais par le poste.
 */
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ObjectLockContext } from '../context/object-lock.js';
import { useSiteReload } from '../context/useSiteReload.js';
import { useSessionIdentity } from '../auth/identity.js';
import { SERVICE_POLL_MS, SERVICE_WAIT_MS } from '../state/service-validation-request.js';
import { readProofJob, requestProofIssue, type IssuedProof } from '../state/proof-issue-request.js';

export type ProofIssueNotice = 'queued' | 'running' | 'failed' | 'waiting' | 'unavailable' | 'issued';

export type ProofIssueState = {
  readonly available: boolean;
  /** La version dont l'émission est en cours ou vient d'aboutir. */
  readonly versionId: string | null;
  readonly notice: ProofIssueNotice | null;
  readonly issued: IssuedProof | null;
  readonly request: (versionId: string) => void;
};

export function useProofIssue(siteId: string, profileKey: string | null): ProofIssueState {
  const config = useContext(ObjectLockContext);
  const { orgId } = useSessionIdentity();
  const siteReload = useSiteReload();
  const reload = useRef(siteReload);
  reload.current = siteReload;
  const [versionId, setVersionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ProofIssueNotice | null>(null);
  const [issued, setIssued] = useState<IssuedProof | null>(null);
  const live = useRef(true);
  const busy = useRef(false);

  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);

  const request = useCallback((target: string): void => {
    if (config === null || profileKey === null || busy.current) return;
    busy.current = true;
    void (async () => {
      const started = performance.now();
      setVersionId(target);
      setIssued(null);
      setNotice('queued');
      try {
        const jobId = await requestProofIssue(config, { orgId, siteId, versionId: target, profileKey });
        if (!live.current) return;
        if (jobId === null) { setNotice('unavailable'); return; }
        const sleep = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });
        while (live.current && performance.now() - started < SERVICE_WAIT_MS) {
          await sleep(SERVICE_POLL_MS);
          if (!live.current) return;
          const job = await readProofJob(config, jobId);
          if (job === null) continue;
          if (job.state === 'queued' || job.state === 'running') { setNotice(job.state); continue; }
          if (job.state !== 'succeeded') { setNotice('failed'); return; }
          setIssued(job.proof);
          setNotice('issued');
          reload.current();
          return;
        }
        if (live.current) setNotice('waiting');
      } finally {
        busy.current = false;
      }
    })();
  }, [config, orgId, siteId, profileKey]);

  return { available: config !== null && profileKey !== null, versionId, notice, issued, request };
}
