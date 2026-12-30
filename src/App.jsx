import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, LogOut, Plus, Search, ShieldCheck, Users, UserRound, Store, Pencil, Trash2, X, Eye, EyeOff, RefreshCw, Moon, Sun, Upload, Image as ImageIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import * as api from './api'
import './App.css'

const THEME_KEY = 'admin_theme'
// A API também aceita 'supervisor', mas nenhuma rota dá acesso a esse perfil.
const ROLES = { user: 'Usuário', manager: 'Gerente', admin: 'Administrador' }
const PAGE_SIZE_OPTIONS = [10, 20, 50]

function imageFileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem.'))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('A imagem deve ter no máximo 5 MB.'))
      return
    }
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('O arquivo de imagem é inválido.'))
      image.onload = () => {
        const maxSize = 800
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/webp', 0.82))
      }
      image.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

const sections = {
  funcionarios: { title: 'Funcionários', singular: 'funcionário', icon: UserRound, endpoint: '/admin/funcionarios' },
  clientes: { title: 'Clientes', singular: 'cliente', icon: Users, endpoint: '/admin/clientes' },
  vendedores: { title: 'Vendedores', singular: 'vendedor', icon: Store, endpoint: '/admin/vendedores' },
}

function hasAdminRole(user) {
  const roles = [user?.role, user?.tag, ...(Array.isArray(user?.tags) ? user.tags : [])]
  return roles.some((role) => String(role || '').toLowerCase() === 'admin')
}

function ThemeButton({ theme, onToggle }) {
  const dark = theme === 'dark'
  return <button type="button" className="icon-button theme-toggle" onClick={onToggle} aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'} title={dark ? 'Tema claro' : 'Tema escuro'}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
}

function Login({ onLogin, message, theme, onToggleTheme }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api.login(username, password)
      onLogin()
    } catch (err) {
      setError(err.message || 'Não foi possível entrar. Verifique a conexão com a API.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-theme"><ThemeButton theme={theme} onToggle={onToggleTheme} /></div>
      <section className="login-card">
        <div className="brand-mark"><ShieldCheck size={23} strokeWidth={2.1} /></div>
        <div className="eyebrow">RIO GRANDENSE · ADMINISTRAÇÃO</div>
        <h1>Acesse o painel</h1>
        <p className="login-copy">Entre com sua conta administrativa para continuar.</p>
        <form onSubmit={submit} className="login-form">
          <label>Usuário<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Seu usuário" required /></label>
          <label>Senha
            <span className="password-field"><input autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Sua senha" required /><button type="button" className="icon-button reveal" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
          </label>
          {(error || message) && <div className="notice error" role="alert">{error || message}</div>}
          <button className="button primary login-submit" disabled={loading}>{loading ? 'Entrando…' : 'Entrar no painel'}<span aria-hidden="true">→</span></button>
        </form>
        <div className="login-foot"><KeyRound size={14} /> Acesso protegido para administradores</div>
      </section>
    </main>
  )
}

function emptyForm(section) {
  if (section === 'funcionarios') return { usuario: '', senha: '', role: 'user', codusur: '', codsupervisor: '' }
  if (section === 'clientes') return { CODCLI: '', NUMDOC: '', SENHA: '', NOME: '', PERMISSAO: false, CODUSUR: '' }
  return { CODUSUR: '', NOME: '', FOTO: '', TELEFONE: '' }
}

function Editor({ section, initial, onClose, onSave, busy }) {
  const editing = Boolean(initial)
  const [form, setForm] = useState(() => ({ ...emptyForm(section), ...(initial || {}), senha: '', SENHA: '' }))
  const [showPassword, setShowPassword] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [processingPhoto, setProcessingPhoto] = useState(false)
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const input = (key, label, options = {}) => <label key={key}>{label}<input type={options.type || 'text'} value={form[key] ?? ''} onChange={(event) => set(key, event.target.value)} placeholder={options.placeholder || ''} required={options.required} maxLength={options.maxLength} autoComplete={options.autoComplete} /></label>
  const numberInput = (key, label, required = false) => <label key={key}>{label}<input type="number" value={form[key] ?? ''} onChange={(event) => set(key, event.target.value)} required={required} /></label>

  async function selectPhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setProcessingPhoto(true)
    setSaveError('')
    try {
      set('FOTO', await imageFileToDataUrl(file))
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setProcessingPhoto(false)
      event.target.value = ''
    }
  }

  async function submit(event) {
    event.preventDefault()
    // Envia só os campos do contrato; a resposta traz extras como ID e celular.
    const payload = Object.fromEntries(Object.keys(emptyForm(section)).map((key) => [key, form[key]]))
    if (section === 'funcionarios') {
      if (payload.codusur === '') payload.codusur = null
      else if (payload.codusur != null) payload.codusur = Number(payload.codusur)
      if (payload.codsupervisor === '') payload.codsupervisor = null
      else if (payload.codsupervisor != null) payload.codsupervisor = Number(payload.codsupervisor)
      if (editing && !payload.senha) delete payload.senha
    } else if (section === 'clientes') {
      if (editing) delete payload.CODCLI
      if (payload.CODUSUR === '') payload.CODUSUR = null
      else if (payload.CODUSUR != null) payload.CODUSUR = Number(payload.CODUSUR)
      if (!editing) payload.CODCLI = Number(payload.CODCLI)
      if (editing && !payload.SENHA) delete payload.SENHA
    } else {
      if (editing) delete payload.CODUSUR
      else payload.CODUSUR = Number(payload.CODUSUR)
      if (!payload.FOTO) payload.FOTO = null
      // No PUT, "" é o que limpa o telefone.
      if (!payload.TELEFONE) payload.TELEFONE = editing ? '' : null
    }
    setSaveError('')
    try { await onSave(payload) }
    catch (error) { setSaveError(error.message || 'Não foi possível salvar o cadastro.') }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <div className="modal-head"><div><div className="eyebrow">CADASTRO</div><h2 id="editor-title">{editing ? `Editar ${sections[section].singular}` : `Novo ${sections[section].singular}`}</h2></div><button className="icon-button" onClick={onClose} aria-label="Fechar"><X size={19} /></button></div>
      <form onSubmit={submit} className="editor-form">
        {saveError && <div className="notice error" role="alert">{saveError}</div>}
        {section === 'funcionarios' && <>
          {input('usuario', 'Usuário', { required: true, maxLength: 20 })}
          <label>{editing ? 'Nova senha (opcional)' : 'Senha'}<span className="password-field"><input type={showPassword ? 'text' : 'password'} value={form.senha} onChange={(event) => set('senha', event.target.value)} required={!editing} /> <button type="button" className="icon-button reveal" onClick={() => setShowPassword(!showPassword)} aria-label="Alternar visibilidade da senha">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          <label>Perfil<select value={form.role} onChange={(event) => set('role', event.target.value)} required>{Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="form-grid">{numberInput('codusur', 'Código do vendedor')}{numberInput('codsupervisor', 'Código do supervisor')}</div>
        </>}
        {section === 'clientes' && <>
          {!editing && numberInput('CODCLI', 'Código do cliente', true)}
          {input('NOME', 'Nome', { required: true, maxLength: 80 })}
          {input('NUMDOC', 'CPF ou CNPJ', { required: true, maxLength: 80 })}
          <label>{editing ? 'Nova senha (opcional)' : 'Senha do portal'}<span className="password-field"><input type={showPassword ? 'text' : 'password'} value={form.SENHA} onChange={(event) => set('SENHA', event.target.value)} required={!editing} /><button type="button" className="icon-button reveal" onClick={() => setShowPassword(!showPassword)} aria-label="Alternar visibilidade da senha">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          {numberInput('CODUSUR', 'Código do vendedor responsável')}
          <label className="checkbox-line"><input type="checkbox" checked={Boolean(form.PERMISSAO)} onChange={(event) => set('PERMISSAO', event.target.checked)} /> Permitir acesso ao portal do cliente</label>
        </>}
        {section === 'vendedores' && <>
          {!editing && numberInput('CODUSUR', 'Código do vendedor', true)}
          {input('NOME', 'Nome', { required: true, maxLength: 80 })}
          {input('TELEFONE', 'Telefone')}
          <div className="photo-field">
            <span className="field-label">Foto do vendedor</span>
            <div className="photo-picker">
              <div className="photo-preview">{form.FOTO ? <img src={api.imageUrl(form.FOTO)} alt="Prévia da foto do vendedor" /> : <ImageIcon size={25} />}</div>
              <div className="photo-options">
                <label className="button secondary upload-button"><Upload size={15} /> {processingPhoto ? 'Processando…' : 'Escolher imagem'}<input type="file" accept="image/*" onChange={selectPhoto} disabled={processingPhoto} /></label>
                <small>JPG, PNG ou WebP, até 5 MB. A imagem será reduzida para até 800 px.</small>
                {form.FOTO && <button type="button" className="remove-photo" onClick={() => set('FOTO', '')}>Remover foto</button>}
              </div>
            </div>
          </div>
        </>}
        <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={busy || processingPhoto}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Criar cadastro'}</button></div>
      </form>
    </section>
  </div>
}

function Toggle({ enabled, disabled, onChange }) {
  return <button type="button" className={`toggle ${enabled ? 'on' : ''}`} role="switch" aria-checked={enabled} aria-label={enabled ? 'Desativar acesso ao portal' : 'Ativar acesso ao portal'} disabled={disabled} onClick={onChange}><span /></button>
}

function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const [user, setUser] = useState(null)
  const [authState, setAuthState] = useState('checking')
  const [authMessage, setAuthMessage] = useState('')
  const [section, setSection] = useState('funcionarios')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState(null)
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')

  const showLogin = useCallback((message = '') => {
    setUser(null)
    setRows([])
    setEditor(null)
    setNotice(null)
    setAuthMessage(message)
    setAuthState('login')
  }, [])

  const logout = useCallback(async () => {
    showLogin()
    try { await api.logout() }
    catch { setAuthMessage('Não foi possível encerrar a sessão no servidor. Verifique a conexão, entre e saia novamente.') }
  }, [showLogin])

  const checkSession = useCallback(async () => {
    setAuthState('checking')
    try {
      const profile = await api.request('/auth/me')
      setUser(profile)
      setAuthState(hasAdminRole(profile) ? 'ready' : 'forbidden')
    } catch (error) {
      if (error instanceof api.SessionExpiredError) return
      setAuthMessage(error.message)
      setAuthState('error')
    }
  }, [])

  useEffect(() => {
    api.setSessionExpiredHandler((hadSession) => showLogin(hadSession ? 'Sua sessão expirou. Entre novamente.' : ''))
    checkSession()
  }, [checkSession, showLogin])

  const loadRows = useCallback(async () => {
    if (authState !== 'ready') return
    setLoading(true)
    try { setRows(await api.request(sections[section].endpoint) || []) }
    catch (error) {
      if (error instanceof api.SessionExpiredError) return
      setNotice({ type: 'error', text: error.message })
      setRows([])
    }
    finally { setLoading(false) }
  }, [authState, section])

  useEffect(() => { loadRows() }, [loadRows])
  useEffect(() => { setSearch(''); setPage(1) }, [section])
  useEffect(() => { setPage(1) }, [search, pageSize])

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('pt-BR')
    if (!query) return rows
    return rows.filter((row) => Object.entries(row).filter(([key, value]) => key !== 'FOTO' && value != null).some(([, value]) => String(value).toLocaleLowerCase('pt-BR').includes(query)))
  }, [rows, search])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredRows.slice(start, start + pageSize)
  }, [filteredRows, currentPage, pageSize])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  async function saveRecord(payload) {
    setSaving(true)
    try {
      const current = editor.record
      let path = sections[section].endpoint
      let method = 'POST'
      if (current) {
        method = 'PUT'
        const id = section === 'funcionarios' ? current.id : section === 'clientes' ? current.CODCLI : current.CODUSUR
        path += `/${encodeURIComponent(id)}`
      }
      await api.request(path, { method, body: JSON.stringify(payload) })
      setEditor(null)
      setNotice({ type: 'success', text: `${sections[section].singular[0].toUpperCase()}${sections[section].singular.slice(1)} ${current ? 'atualizado' : 'criado'} com sucesso.` })
      await loadRows()
    } catch (error) { if (!(error instanceof api.SessionExpiredError)) setNotice({ type: 'error', text: error.message }); throw error }
    finally { setSaving(false) }
  }

  async function deleteRecord(row) {
    const id = section === 'funcionarios' ? row.id : section === 'clientes' ? row.CODCLI : row.CODUSUR
    const label = row.usuario || row.NOME || id
    if (!window.confirm(`Excluir ${sections[section].singular} “${label}”? Esta ação não pode ser desfeita.`)) return
    setBusyId(id)
    try {
      await api.request(`${sections[section].endpoint}/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setNotice({ type: 'success', text: 'Cadastro excluído com sucesso.' })
      await loadRows()
    } catch (error) { if (!(error instanceof api.SessionExpiredError)) setNotice({ type: 'error', text: error.message }) }
    finally { setBusyId(null) }
  }

  async function togglePermission(row) {
    setBusyId(row.CODCLI)
    try {
      await api.request(`/admin/clientes/${encodeURIComponent(row.CODCLI)}`, { method: 'PUT', body: JSON.stringify({ PERMISSAO: !row.PERMISSAO }) })
      setRows((current) => current.map((item) => item.CODCLI === row.CODCLI ? { ...item, PERMISSAO: !row.PERMISSAO } : item))
      setNotice({ type: 'success', text: `Acesso ao portal ${row.PERMISSAO ? 'desativado' : 'ativado'}.` })
    } catch (error) { if (!(error instanceof api.SessionExpiredError)) setNotice({ type: 'error', text: error.message }) }
    finally { setBusyId(null) }
  }

  if (authState === 'checking') return <div className="loading-screen"><span className="spinner" />Verificando acesso administrativo…</div>
  if (authState === 'login') return <Login onLogin={checkSession} message={authMessage} theme={theme} onToggleTheme={toggleTheme} />
  if (authState === 'error') return <main className="login-page"><div className="login-theme"><ThemeButton theme={theme} onToggle={toggleTheme} /></div><section className="login-card access-denied"><div className="brand-mark muted"><ShieldCheck size={23} /></div><div className="eyebrow">FALHA DE CONEXÃO</div><h1>Não foi possível verificar o acesso</h1><p className="login-copy">{authMessage}</p><button className="button primary" onClick={checkSession}><RefreshCw size={16} /> Tentar novamente</button></section></main>
  if (authState === 'forbidden') return <main className="login-page"><div className="login-theme"><ThemeButton theme={theme} onToggle={toggleTheme} /></div><section className="login-card access-denied"><div className="brand-mark muted"><ShieldCheck size={23} /></div><div className="eyebrow">ACESSO RESTRITO</div><h1>Sem permissão</h1><p className="login-copy">Esta área está disponível apenas para usuários com perfil administrador.</p><button className="button secondary" onClick={logout}><LogOut size={16} /> Sair da conta</button></section></main>

  const activeSection = sections[section]
  const ActiveIcon = activeSection.icon
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#inicio" aria-label="Rio Grandense Admin"><span className="brand-mark"><ShieldCheck size={22} /></span><span><strong>rio grandense</strong><small>PAINEL ADMINISTRATIVO</small></span></a>
      <div className="side-label">GERENCIAMENTO</div>
      <nav className="side-nav" aria-label="Gerenciamento">
        {Object.entries(sections).map(([key, item]) => { const Icon = item.icon; return <button key={key} className={`nav-item ${section === key ? 'selected' : ''}`} onClick={() => setSection(key)}><Icon size={18} strokeWidth={1.8} /><span>{item.title}</span>{section === key && <span className="nav-active" />}</button> })}
      </nav>
      <div className="sidebar-bottom"><div className="secure-label"><span className="secure-dot" /><span>Conexão segura<br /><small>Área exclusiva para admin</small></span></div><button className="nav-item logout" onClick={logout}><LogOut size={17} /><span>Sair do painel</span></button></div>
    </aside>

    <main className="main-area">
      <header className="topbar"><div className="breadcrumb">Administração <span>/</span> <strong>{activeSection.title}</strong></div><div className="topbar-actions"><ThemeButton theme={theme} onToggle={toggleTheme} /><div className="user-chip"><span className="avatar">{(user?.usuario || 'A').slice(0, 1).toUpperCase()}</span><span><strong>{user?.usuario || 'Administrador'}</strong><small>Administrador</small></span></div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">CONTROLE DE ACESSO E CADASTROS</div><h1>{activeSection.title}</h1><p>Gerencie contas, dados e permissões de acesso.</p></div><button className="button primary" onClick={() => setEditor({ record: null })}><Plus size={17} /> Novo {activeSection.singular}</button></div>
        {notice && <div className={`notice ${notice.type}`} role="status"><span>{notice.text}</span><button className="icon-button" aria-label="Fechar aviso" onClick={() => setNotice(null)}><X size={16} /></button></div>}
        <section className="data-card">
          <div className="table-toolbar"><div className="table-heading"><span className="section-icon"><ActiveIcon size={18} /></span><div><h2>Todos os {activeSection.title.toLocaleLowerCase('pt-BR')}</h2><p>{rows.length} {rows.length === 1 ? 'registro' : 'registros'} cadastrados</p></div></div><div className="toolbar-actions"><label className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cadastro..." /></label><button className="icon-button refresh" onClick={loadRows} aria-label="Atualizar lista" disabled={loading}><RefreshCw size={17} className={loading ? 'spin' : ''} /></button></div></div>
          {loading ? <div className="table-state"><span className="spinner" />Carregando cadastros…</div> : filteredRows.length === 0 ? <div className="table-state empty"><div className="empty-icon"><ActiveIcon size={23} /></div><strong>{search ? 'Nenhum resultado encontrado' : 'Nenhum cadastro por aqui'}</strong><span>{search ? 'Tente buscar por outro termo.' : 'Crie um novo cadastro para começar.'}</span>{!search && <button className="button secondary" onClick={() => setEditor({ record: null })}><Plus size={16} /> Novo {activeSection.singular}</button>}</div> : <div className="table-wrap"><table><thead><tr>{section === 'funcionarios' ? <><th>FUNCIONÁRIO</th><th>PERFIL</th><th>CÓD. VENDEDOR</th><th>CÓD. SUPERVISOR</th></> : section === 'clientes' ? <><th>CLIENTE</th><th>CÓD. CLIENTE</th><th>DOCUMENTO</th><th>ACESSO AO PORTAL</th></> : <><th>VENDEDOR</th><th>CÓD. VENDEDOR</th><th>TELEFONE</th></>}<th className="actions-head">AÇÕES</th></tr></thead><tbody>{paginatedRows.map((row, index) => {
            const id = section === 'funcionarios' ? row.id : section === 'clientes' ? row.CODCLI : row.CODUSUR
            return <tr key={id ?? index}>
              {section === 'funcionarios' && <><td><div className="identity"><span className="row-avatar">{(row.usuario || '?').slice(0, 1).toUpperCase()}</span><span><strong>{row.usuario}</strong><small>ID {row.id}</small></span></div></td><td><span className="role-pill">{ROLES[row.role] || row.role || '—'}</span></td><td>{row.codusur ?? '—'}</td><td>{row.codsupervisor ?? '—'}</td></>}
              {section === 'clientes' && <><td><div className="identity"><span className="row-avatar client">{(row.NOME || '?').slice(0, 1).toUpperCase()}</span><span><strong>{row.NOME || 'Sem nome'}</strong><small>Vendedor {row.CODUSUR ?? '—'}</small></span></div></td><td className="code-cell">{row.CODCLI}</td><td>{row.NUMDOC || '—'}</td><td><div className="permission-cell"><Toggle enabled={Boolean(row.PERMISSAO)} disabled={busyId === row.CODCLI} onChange={() => togglePermission(row)} /><span className={row.PERMISSAO ? 'enabled' : 'disabled'}>{row.PERMISSAO ? 'Ativo' : 'Inativo'}</span></div></td></>}
              {section === 'vendedores' && <><td><div className="identity">{row.FOTO ? <img className="row-photo" src={api.imageUrl(row.FOTO)} alt="" /> : <span className="row-avatar seller">{(row.NOME || '?').slice(0, 1).toUpperCase()}</span>}<span><strong>{row.NOME || 'Sem nome'}</strong><small>{row.FOTO ? 'Foto cadastrada' : 'Sem foto'}</small></span></div></td><td className="code-cell">{row.CODUSUR}</td><td>{row.TELEFONE || '—'}</td></>}
              <td><div className="row-actions"><button className="icon-button edit" onClick={() => setEditor({ record: row })} aria-label={`Editar ${activeSection.singular}`} title="Editar"><Pencil size={16} /></button><button className="icon-button delete" onClick={() => deleteRecord(row)} disabled={busyId === id} aria-label={`Excluir ${activeSection.singular}`} title="Excluir"><Trash2 size={16} /></button></div></td>
            </tr>
          })}</tbody></table></div>}
          {!loading && filteredRows.length > 0 && <div className="table-footer"><div className="page-summary"><span>Exibindo <strong>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredRows.length)}</strong> de <strong>{filteredRows.length}</strong></span><label>Por página <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>{PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}</select></label></div><div className="pagination"><button className="icon-button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} aria-label="Página anterior"><ChevronLeft size={15} /></button><span>Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong></span><button className="icon-button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} aria-label="Próxima página"><ChevronRight size={15} /></button></div></div>}
        </section>
        <footer className="page-footer">Rio Grandense <span>·</span> Administração de usuários</footer>
      </div>
    </main>
    {editor && <Editor section={section} initial={editor.record} busy={saving} onClose={() => setEditor(null)} onSave={saveRecord} />}
  </div>
}

export default App
