import { useEffect, useRef, useState } from 'react'
import DashboardShell from '../components/DashboardShell'
import PageLoading from '../components/PageSkeleton'
import { useAuth } from '../lib/auth'
import {
  DataDataset, DataExportPreview, DataImportPreview, DataJob,
  apiDataDatasets, apiDataExportPreview, apiDataExportStart, apiDataImportCancel,
  apiDataImportConfirm, apiDataImportPreview, apiDataJobs, apiDownloadExport,
} from '../lib/api'
import '../styles/AdminData.css'

type Tab = 'export' | 'import' | 'history'

const STATUS_TONE: Record<string, string> = {
  succeeded: 'general', ready: 'sale', running: 'sale', failed: 'sale',
  cancelled: 'sale', queued: 'sale',
}

function bytes(n: number) {
  return n.toLocaleString()
}

function JobStatus({ job }: { job: DataJob }) {
  return <span className={`badge badge-${STATUS_TONE[job.status] || 'general'}`}>
    {job.status_label}
  </span>
}

export default function AdminData() {
  const { user, ready } = useAuth()
  const [tab, setTab] = useState<Tab>('export')
  const [datasets, setDatasets] = useState<DataDataset[]>([])
  const [exportKey, setExportKey] = useState('members')
  const [preview, setPreview] = useState<DataExportPreview | null>(null)
  const [exportJob, setExportJob] = useState<DataJob | null>(null)
  const [importKey, setImportKey] = useState('members')
  const [importPreview, setImportPreview] = useState<DataImportPreview | null>(null)
  const [importJob, setImportJob] = useState<DataJob | null>(null)
  const [mode, setMode] = useState<'merge' | 'skip'>('merge')
  const [jobs, setJobs] = useState<DataJob[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!ready || !user) return
    apiDataDatasets()
      .then((r) => {
        setDatasets(r.datasets)
        const firstImport = r.datasets.find((d) => d.importable)
        if (firstImport) setImportKey(firstImport.key)
      })
      .catch((e) => setError(String(e).includes('403')
        ? 'You do not have permission to use the data centre.'
        : String(e)))
      .finally(() => setInitialLoading(false))
    loadJobs()
  }, [ready, user])

  useEffect(() => {
    if (!ready || !user) return
    loadPreview(exportKey)
  }, [ready, user, exportKey])

  async function loadPreview(key: string) {
    setBusy('preview')
    setError('')
    try {
      const r = await apiDataExportPreview(key)
      setPreview(r)
      setExportJob(null)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function loadJobs() {
    try {
      const r = await apiDataJobs()
      setJobs(r.results)
    } catch {
      /* permission errors are shown by the datasets call */
    }
  }

  async function generateExport() {
    if (!preview) return
    setBusy('export')
    setError('')
    setNotice('')
    try {
      const job = await apiDataExportStart(preview.dataset)
      setExportJob(job)
      setNotice(`${preview.label} spreadsheet generated.`)
      loadJobs()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file) return
    setBusy('import')
    setError('')
    setNotice('')
    setImportPreview(null)
    setImportJob(null)
    try {
      const r = await apiDataImportPreview(importKey, file)
      setImportPreview(r.preview)
      setImportJob(r.job)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function confirmImport() {
    if (!importJob) return
    setBusy('confirm')
    setError('')
    try {
      const r = await apiDataImportConfirm(importJob.id, mode)
      setImportJob(r.job)
      setNotice(r.job.message)
      loadJobs()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function cancelImport() {
    if (!importJob) return
    setBusy('cancel')
    try {
      await apiDataImportCancel(importJob.id)
      setImportJob(null)
      setImportPreview(null)
      setNotice('Import cancelled; nothing was changed.')
      loadJobs()
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy('')
    }
  }

  async function download(job: DataJob) {
    setError('')
    try {
      const base = `namets-${job.dataset.replace(/_/g, '-')}-${job.id}.xlsx`
      await apiDownloadExport(job.id, base)
    } catch (e) {
      setError(String(e))
    }
  }

  if (!ready) return <p>Loading…</p>
  if (!user) return <p className="error">Sign in to open the data centre.</p>

  const importable = datasets.filter((d) => d.importable)
  const selectedImport = datasets.find((d) => d.key === importKey)

  return (
    <DashboardShell title="Data Centre">
      <div className="exco-page-head">
        <div>
          <span className="exco-eyebrow">Administration · Data Hub</span>
          <h1>Data Centre</h1>
          <p>Export any dataset to Excel, preview imports before they touch the database, and keep a record of every run.</p>
        </div>
        <div className="exco-head-actions">
          <span className="exco-chip accent"><i className="fas fa-shield-alt" aria-hidden="true" /> Audit logged</span>
        </div>
      </div>

      <div className="exco-page-body">
      <div className="data-tabs" role="tablist">
        {([
          ['export', 'Export'],
          ['import', 'Import'],
          ['history', 'History'],
        ] as [Tab, string][]).map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key}
                  className={tab === key ? 'active' : ''}
                  onClick={() => { setTab(key); setError(''); setNotice('') }}>
            {label}
          </button>
        ))}
      </div>

      {error && <p className="text-danger" style={{ marginTop: 12 }}>{error}</p>}
      {notice && <p className="subscription-note" style={{ marginTop: 12 }}>{notice}</p>}

      {initialLoading && !error ? (
        <div className="exco-panel"><PageLoading label="Loading datasets…" /></div>
      ) : (<>
      {tab === 'export' && (
        <>
          <div className="dataset-grid">
            {datasets.map((d) => (
              <button key={d.key}
                      className={`dataset-card${exportKey === d.key ? ' active' : ''}`}
                      onClick={() => setExportKey(d.key)}>
                <strong>{d.label}</strong>
                <span>{d.description}</span>
                <em>{bytes(d.total)} row{d.total === 1 ? '' : 's'}{d.importable ? ' · importable' : ''}</em>
              </button>
            ))}
          </div>

          {preview && (
            <div className="glass-card card-reveal mt-lg">
              <div className="card-body">
                <div className="data-panel-head">
                  <div>
                    <h3 className="card-title" style={{ marginBottom: 2 }}>{preview.label}</h3>
                    <p className="card-desc" style={{ margin: 0 }}>
                      {bytes(preview.total)} rows · {preview.columns.length} columns · showing the first {preview.rows.length}
                    </p>
                  </div>
                  <button className="btn btn-primary btn-sm" disabled={busy === 'export'}
                          onClick={generateExport}>
                    {busy === 'export' ? 'Generating…' : 'Generate Excel'}
                  </button>
                </div>

                <div className="table-wrap">
                  <table className="table data-table">
                    <thead>
                      <tr>{preview.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((row, i) => (
                        <tr key={i}>
                          {preview.columns.map((c) => (
                            <td key={c.key}>{row[c.label] || '—'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {exportJob && (
                  <div className="export-ready">
                    <span>{exportJob.message}</span>
                    <button className="btn btn-primary btn-sm" onClick={() => download(exportJob)}>
                      Download {exportJob.rows_total.toLocaleString()} rows
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'import' && (
        <>
          <div className="import-datasets">
            {importable.map((d) => (
              <button key={d.key}
                      className={`chip-button${importKey === d.key ? ' active' : ''}`}
                      onClick={() => { setImportKey(d.key); setImportPreview(null); setImportJob(null) }}>
                {d.label}
              </button>
            ))}
          </div>

          <div className="glass-card card-reveal mt-md">
            <div className="card-body">
              <h3 className="card-title">Upload a workbook</h3>
              <p className="card-desc">
                {selectedImport?.description || 'Choose a dataset above.'} Use an .xlsx or CSV file
                with a heading row. Existing rows are matched on their unique key
                (email for people, slug for events); duplicate rows inside the file are skipped.
              </p>
              <label className="dropzone">
                <input ref={fileRef} type="file" accept=".xlsx,.xlsm,.csv"
                       onChange={(e) => pickFile(e.target.files?.[0])} />
                <span className="dropzone-icon" aria-hidden="true"><i className="far fa-file-lines" /></span>
                <strong>{busy === 'import' ? 'Checking the file…' : 'Choose an Excel or CSV file'}</strong>
                <small>Nothing is written until you confirm the preview.</small>
              </label>
            </div>
          </div>

          {importPreview && importJob && (
            <div className="glass-card card-reveal mt-lg">
              <div className="card-body">
                <div className="data-panel-head">
                  <div>
                    <h3 className="card-title" style={{ marginBottom: 2 }}>Preview · {importPreview.label}</h3>
                    <p className="card-desc" style={{ margin: 0 }}>
                      {importPreview.rows_total.toLocaleString()} data
                      row{importPreview.rows_total === 1 ? '' : 's'} in {importJob.original_filename || 'the upload'}
                    </p>
                  </div>
                  {importJob.status === 'ready' && (
                    <div className="import-actions">
                      <button className="btn btn-secondary btn-sm" disabled={!!busy}
                              onClick={cancelImport}>Cancel</button>
                      <button className="btn btn-primary btn-sm" disabled={!!busy}
                              onClick={confirmImport}>
                        {busy === 'confirm' ? 'Applying…' : 'Confirm import'}
                      </button>
                    </div>
                  )}
                </div>

                {importJob.status === 'ready' && (
                  <>
                    <div className="import-counts">
                      {([
                        ['new', 'New rows', importPreview.counts.new],
                        ['update', 'Updates', importPreview.counts.update],
                        ['duplicate', 'Duplicates in file', importPreview.counts.duplicate],
                        ['error', 'Rows with errors', importPreview.counts.error],
                      ] as [string, string, number][]).map(([tone, label, count]) => (
                        <div key={tone} className={`import-count tone-${tone}`}>
                          <b>{count.toLocaleString()}</b>
                          <span>{label}</span>
                        </div>
                      ))}
                    </div>

                    <fieldset className="import-mode">
                      <legend>When a row already exists:</legend>
                      <label>
                        <input type="radio" name="mode" checked={mode === 'merge'}
                               onChange={() => setMode('merge')} />
                        Update it with the values in the file
                      </label>
                      <label>
                        <input type="radio" name="mode" checked={mode === 'skip'}
                               onChange={() => setMode('skip')} />
                        Leave it untouched
                      </label>
                    </fieldset>

                    <div className="table-wrap">
                      <table className="table data-table">
                        <thead>
                          <tr>
                            <th>Row</th><th>Status</th>
                            {importPreview.columns.slice(0, 5).map((c) => <th key={c}>{c}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {importPreview.samples.map((s) => (
                            <tr key={s.row}>
                              <td>{s.row}</td>
                              <td><span className={`row-status ${s.status}`}>{s.status}</span></td>
                              {importPreview.columns.slice(0, 5).map((c) => (
                                <td key={c}>{s.values[c] || s.message || '—'}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {!!importPreview.errors.length && (
                      <div className="import-errors">
                        <strong>Needs attention</strong>
                        <ul>
                          {importPreview.errors.map((e) => (
                            <li key={e.row}><span>Row {e.row}</span> {e.error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}

                {importJob.status === 'succeeded' && (
                  <div className="import-done">
                    <span className="import-done-icon" aria-hidden="true"><i className="far fa-circle-check" /></span>
                    <div>
                      <h3 className="card-title">Import complete</h3>
                      <p className="card-desc">{importJob.message}</p>
                      <div className="import-counts">
                        <div className="import-count tone-new"><b>{importJob.rows_inserted}</b><span>Added</span></div>
                        <div className="import-count tone-update"><b>{importJob.rows_updated}</b><span>Updated</span></div>
                        <div className="import-count tone-duplicate"><b>{importJob.rows_skipped}</b><span>Skipped</span></div>
                        <div className="import-count tone-error"><b>{importJob.rows_failed}</b><span>Failed</span></div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'history' && (
        <div className="glass-card card-reveal mt-lg">
          <div className="card-body">
            <div className="data-panel-head">
              <h3 className="card-title" style={{ marginBottom: 0 }}>Recent runs</h3>
              <button className="btn btn-secondary btn-sm" onClick={loadJobs}>Refresh</button>
            </div>
            {!jobs.length && <p className="card-desc">No exports or imports yet.</p>}
            {!!jobs.length && (
              <div className="table-wrap">
                <table className="table data-table history-table">
                  <thead>
                    <tr>
                      <th>When</th><th>Type</th><th>Dataset</th><th>Status</th>
                      <th>Rows</th><th>By</th><th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((job) => (
                      <tr key={`${job.kind}-${job.id}`}>
                        <td>{job.created_at ? new Date(job.created_at).toLocaleString() : '—'}</td>
                        <td style={{ textTransform: 'capitalize' }}>{job.kind}</td>
                        <td>{datasets.find((d) => d.key === job.dataset)?.label || job.dataset}</td>
                        <td><JobStatus job={job} /></td>
                        <td>
                          {job.kind === 'import' && job.status !== 'ready'
                            ? <>{job.rows_inserted} added · {job.rows_updated} updated</>
                            : bytes(job.rows_total)}
                        </td>
                        <td>{job.created_by || '—'}</td>
                        <td>
                          {job.kind === 'export' && job.status === 'succeeded' && (
                            <button className="btn btn-secondary btn-sm"
                                    onClick={() => download(job)}>Download</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
      </>)}
      </div>
    </DashboardShell>
  )
}
