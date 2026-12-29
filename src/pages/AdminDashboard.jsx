import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BarChart3, Eye, EyeOff, FileText, FolderKanban, ImagePlus, KeyRound, LayoutDashboard, LogOut, Mail, Moon, Plus, Save, Settings, ShieldCheck, Sun, Trash2, UserRound, Wrench, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { usePortfolio } from '../context/PortfolioContext';
import ContactMessages from '../components/ContactMessages';
import { compressImage } from '../utils/imageUpload';
import { adminRequest, clearAdminToken, updateAdminCredentials, verifyAdminSession } from '../services/api';
const isValidOptionalUrl = (value) => {
  if (!value?.trim()) return true;
  try { return ['http:', 'https:'].includes(new URL(value).protocol); }
  catch { return false; }
};

const tabs = [
  { id: 'overview', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'profile', label: 'Profile', Icon: UserRound },
  { id: 'about', label: 'About', Icon: FileText },
  { id: 'skills', label: 'Skills', Icon: Wrench },
  { id: 'projects', label: 'Projects', Icon: FolderKanban },
  { id: 'contact', label: 'Contact', Icon: Mail },
  { id: 'settings', label: 'Settings', Icon: Settings },
];
const blankProject = () => ({ title: '', description: '', technologies: [], category: 'Web', image: '', github: '', demo: '', featured: false, published: true });
const blankSkill = () => ({ name: '', category: 'Frontend', order: 1 });

function Field({ label, value, onChange, placeholder = '', type = 'text', ...props }) {
  return <label className="admin-field">{label}<input type={type} value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} {...props} /></label>;
}
function TextArea({ label, value, onChange, rows = 4, placeholder = '' }) {
  return <label className="admin-field">{label}<textarea rows={rows} value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label>;
}
function ImageControl({ value, onChange, onError }) {
  const [uploading, setUploading] = useState(false);
  const pickImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { onChange(await compressImage(file)); } catch (error) { onError(error.message); }
    finally { setUploading(false); event.target.value = ''; }
  };
  return <div className="admin-image-control"><div className="image-preview">{value ? <img src={value} alt="Current profile preview" /> : <ImagePlus size={25} />}</div><div><label className="upload-button">{uploading ? 'Compressing…' : 'Upload image'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickImage} disabled={uploading} /></label><small>JPG, PNG or WebP · max 8 MB<br />Compressed for local browser storage.</small></div></div>;
}

export default function AdminDashboard() {
  const data = usePortfolio();
  const { profile, about, skills, projects, settings, syncStatus, updateProfile, updateAbout, update, addSkill, editSkill, deleteSkill, addProject, editProject, deleteProject, notify } = data;
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [skillDraft, setSkillDraft] = useState(null);
  const [projectDraft, setProjectDraft] = useState(null);
  const [profileDraft, setProfileDraft] = useState(profile);
  const [aboutDraft, setAboutDraft] = useState(about);
  const [adminUsername, setAdminUsername] = useState('');
  const [credentialsForm, setCredentialsForm] = useState({ currentPassword: '', newUsername: '', newPassword: '', confirmPassword: '' });
  const [credentialsStatus, setCredentialsStatus] = useState({ loading: false, error: '', success: '' });
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    setProfileDraft(profile);
  }, [profile]);

  useEffect(() => {
    setAboutDraft(about);
  }, [about]);

  useEffect(() => {
    let active = true;
    verifyAdminSession()
      .then((session) => {
        if (!active || !session?.username) return;
        setAdminUsername(session.username);
        setCredentialsForm((current) => current.newUsername ? current : { ...current, newUsername: session.username });
      })
      .catch(() => { /* ProtectedAdmin handles redirect on invalid session. */ });
    return () => { active = false; };
  }, []);

  const navigate = useNavigate();
  const publishedProjects = projects.filter((project) => project.published);
  const featuredCount = projects.filter((project) => project.featured && project.published).length;
  const projectDraftIsNew = projectDraft && !projectDraft.id;

  const saveAction = async (action, message) => {
    try { await action(); notify(message); }
    catch (error) { notify(error.message || 'Could not save changes.', 'error'); }
  };
  const changeProfile = (key, value) => setProfileDraft((current) => ({ ...current, [key]: value }));
  const changeSocial = (key, value) => setProfileDraft((current) => ({ ...current, socials: { ...current.socials, [key]: value } }));
  const changeAbout = (changes) => setAboutDraft((current) => ({ ...current, ...changes }));
  const updateProfileStatement = (index, value) => changeProfile('statements', (profileDraft.statements || []).map((item, itemIndex) => itemIndex === index ? value : item));
  const updateAboutBlock = (index, changes) => changeAbout({ contentBlocks: (aboutDraft.contentBlocks || []).map((block, blockIndex) => blockIndex === index ? { ...block, ...changes } : block) });
  const saveProfile = () => {
    if (!profileDraft.name.trim() || !profileDraft.title.trim() || !profileDraft.email.trim()) return notify('Name, title and email are required.', 'error');
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/u.test(profileDraft.email.trim())) return notify('Enter a valid administrator email address.', 'error');
    if (!['github', 'linkedin', 'instagram'].every((key) => isValidOptionalUrl(profileDraft.socials?.[key]))) return notify('Social links must use a valid http:// or https:// URL.', 'error');
    const statements = (profileDraft.statements || []).map((item) => item.trim()).filter(Boolean);
    saveAction(() => updateProfile({ ...profileDraft, email: profileDraft.email.trim(), statements }), 'Profile changes saved.');
  };
  const saveAboutDraft = () => {
    const contentBlocks = (aboutDraft.contentBlocks || [])
      .map((block) => ({ title: String(block?.title || '').trim(), text: String(block?.text || '').trim() }))
      .filter((block) => block.title || block.text);
    saveAction(() => updateAbout({ ...aboutDraft, contentBlocks }), 'About information saved.');
  };
  const signOut = async () => {
    try { await adminRequest('/api/admin/logout', { method: 'POST' }); }
    catch { /* The client token is still cleared even if the API is unreachable. */ }
    clearAdminToken();
    navigate('/admin/login', { replace: true });
  };

  const renderOverview = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">YOUR CREATIVE SPACE</p><h1>Good to see you, {profile.name.split(' ')[0]}<span>.</span></h1><p>A quick look at your portfolio, all in one place.</p></div><Link className="admin-preview-link" to="/" target="_blank"><Eye size={15} /> Preview site <ArrowUpRight size={14} /></Link></div>
    <div className="overview-stats"><div><span className="stat-icon"><UserRound size={18} /></span><small>PROFILE</small><strong>{profile.name ? 'Ready to meet' : 'Needs a name'}</strong><button onClick={() => setActiveTab('profile')}>Edit profile <ArrowUpRight size={13} /></button></div><div><span className="stat-icon"><Wrench size={18} /></span><small>SKILLS</small><strong>{skills.length.toString().padStart(2, '0')} <em>listed</em></strong><button onClick={() => setActiveTab('skills')}>Manage skills <ArrowUpRight size={13} /></button></div><div><span className="stat-icon"><FolderKanban size={18} /></span><small>PUBLISHED PROJECTS</small><strong>{publishedProjects.length.toString().padStart(2, '0')} <em>live</em></strong><button onClick={() => setActiveTab('projects')}>Manage projects <ArrowUpRight size={13} /></button></div><div><span className="stat-icon"><BarChart3 size={18} /></span><small>FEATURED</small><strong>{featuredCount.toString().padStart(2, '0')} <em>on home</em></strong><button onClick={() => setActiveTab('projects')}>Choose featured <ArrowUpRight size={13} /></button></div></div>
    <div className="admin-overview-bottom"><section className="admin-panel"><div className="admin-panel-heading"><div><span className="eyebrow">RECENT WORK</span><h2>Project desk</h2></div><button className="subtle-action" onClick={() => { setActiveTab('projects'); setProjectDraft(blankProject()); }}>Add project <Plus size={15} /></button></div>{projects.slice(0, 4).map((project) => <div className="overview-project-row" key={project.id}><span className={`project-status ${project.published ? 'is-published' : ''}`} /><strong>{project.title}</strong><span>{project.category || 'Uncategorised'}</span><small>{project.published ? 'Published' : 'Draft'}</small></div>)}{!projects.length && <p className="admin-empty">Your next project starts here.</p>}</section><aside className="admin-tip"><span className="eyebrow">A SMALL REMINDER</span><p>Good work doesn’t need to be finished to be worth sharing. Let your process be part of the story.</p><span className="tip-code">{'{ keepMaking: true }'}</span></aside></div>
  </>;

  const renderProfile = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">MAKE YOUR FIRST IMPRESSION COUNT</p><h1>Profile<span>.</span></h1><p>The essentials people see first. Your changes update the public site.</p></div></div>
    <form className="admin-panel edit-panel" onSubmit={(event) => { event.preventDefault(); saveProfile(); }}>
      <h2>About you</h2><ImageControl value={profileDraft.image} onChange={(image) => changeProfile('image', image)} onError={(message) => notify(message, 'error')} />
      <div className="form-grid"><Field label="FULL NAME" value={profileDraft.name} onChange={(value) => changeProfile('name', value)} required /><Field label="PROFESSIONAL TITLE" value={profileDraft.title} onChange={(value) => changeProfile('title', value)} required /><TextArea label="INTRODUCTION" value={profileDraft.introduction} onChange={(value) => changeProfile('introduction', value)} rows={3} /><Field label="CONTACT EMAIL" type="email" value={profileDraft.email} onChange={(value) => changeProfile('email', value)} required /></div>
      <h3 className="form-section-label">YOUR LINKS</h3><div className="form-grid form-grid-three"><Field label="GITHUB URL" value={profileDraft.socials?.github} onChange={(value) => changeSocial('github', value)} placeholder="https://github.com/you" /><Field label="LINKEDIN URL" value={profileDraft.socials?.linkedin} onChange={(value) => changeSocial('linkedin', value)} placeholder="https://linkedin.com/in/you" /><Field label="INSTAGRAM URL" value={profileDraft.socials?.instagram} onChange={(value) => changeSocial('instagram', value)} placeholder="https://instagram.com/you" /></div>
      <div className="content-editor-section"><div className="editor-title"><div><span className="eyebrow">SHORT INTRODUCTIONS</span><h2>Profile notes</h2></div><button className="subtle-action" type="button" onClick={() => changeProfile('statements', [...(profileDraft.statements || []), ''])}><Plus size={14} /> Add text</button></div>
        {(profileDraft.statements || []).map((statement, index) => <div className="profile-note-editor" key={`profile-note-${index}`}><TextArea label={`PROFILE TEXT ${index + 1}`} value={statement} onChange={(value) => updateProfileStatement(index, value)} rows={2} placeholder="A short detail to share on your profile…" /><button className="danger-content-button" type="button" onClick={() => window.confirm('Delete this profile text?') && changeProfile('statements', (profileDraft.statements || []).filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={14} /> Delete text</button></div>)}
        {!(profileDraft.statements || []).length && <p className="content-editor-empty">Optional short lines appear beneath your introduction.</p>}
      </div>
      <div className="admin-form-actions"><span>Profile image and details are saved to MongoDB Atlas for all visitors.</span><button className="button button-primary" type="submit"><Save size={15} /> Save profile</button></div>
    </form>
  </>;

  const renderAbout = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">THE CONTEXT BEHIND THE WORK</p><h1>Your story<span>.</span></h1><p>Share a little more about what motivates you.</p></div></div>
    <form className="admin-panel edit-panel" onSubmit={(event) => { event.preventDefault(); saveAboutDraft(); }}>
      <TextArea label="ABOUT DESCRIPTION" value={aboutDraft.description} onChange={(value) => changeAbout({ description: value })} rows={5} />
      <TextArea label="BACKGROUND" value={aboutDraft.background} onChange={(value) => changeAbout({ background: value })} rows={4} />
      <TextArea label="EDUCATION" value={aboutDraft.education} onChange={(value) => changeAbout({ education: value })} rows={2} />
      <Field label="INTERESTS · SEPARATE EACH WITH A COMMA" value={(aboutDraft.interests || []).join(', ')} onChange={(value) => changeAbout({ interests: value.split(',').map((item) => item.trim()).filter(Boolean) })} />
      <div className="content-editor-section"><div className="editor-title"><div><span className="eyebrow">MORE TO THE STORY</span><h2>About content blocks</h2></div><button className="subtle-action" type="button" onClick={() => changeAbout({ contentBlocks: [...(aboutDraft.contentBlocks || []), { title: '', text: '' }] })}><Plus size={14} /> Add content</button></div>
        {(aboutDraft.contentBlocks || []).map((block, index) => <div className="content-block-editor" key={`about-${index}`}><Field label="HEADING" value={block.title} onChange={(value) => updateAboutBlock(index, { title: value })} placeholder="A chapter or detail" /><TextArea label="DESCRIPTION" value={block.text} onChange={(value) => updateAboutBlock(index, { text: value })} rows={3} placeholder="Add a little more context…" /><button className="danger-content-button" type="button" onClick={() => window.confirm('Delete this About content block?') && changeAbout({ contentBlocks: (aboutDraft.contentBlocks || []).filter((_, itemIndex) => itemIndex !== index) })}><Trash2 size={14} /> Delete block</button></div>)}
        {!(aboutDraft.contentBlocks || []).length && <p className="content-editor-empty">Add optional titled descriptions, or leave this section empty.</p>}
      </div>
      <div className="admin-form-actions"><span>These details appear in the About section.</span><button className="button button-primary" type="submit"><Save size={15} /> Save story</button></div>
    </form>
  </>;

  const beginSkillEdit = (skill) => setSkillDraft({ ...skill });
  const saveSkillDraft = (event) => {
    event.preventDefault();
    if (!skillDraft?.name.trim()) return notify('Add a skill name first.', 'error');
    saveAction(() => skillDraft.id ? editSkill(skillDraft.id, skillDraft) : addSkill(skillDraft), skillDraft.id ? 'Skill updated.' : 'Skill added.');
    setSkillDraft(null);
  };
  const renderSkills = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">THE TOOLS IN YOUR TOOLKIT</p><h1>Skills<span>.</span></h1><p>Keep your growing skill set up to date and in your preferred order.</p></div><button className="button button-primary" onClick={() => setSkillDraft(blankSkill())}><Plus size={16} /> Add skill</button></div>
    {skillDraft && <form className="admin-panel compact-editor" onSubmit={saveSkillDraft}><div className="editor-title"><h2>{skillDraft.id ? 'Edit skill' : 'New skill'}</h2><button type="button" className="icon-button" onClick={() => setSkillDraft(null)} aria-label="Close editor"><X size={17} /></button></div><div className="form-grid form-grid-three"><Field label="SKILL NAME" value={skillDraft.name} onChange={(value) => setSkillDraft({ ...skillDraft, name: value })} required autoFocus /><Field label="CATEGORY" value={skillDraft.category} onChange={(value) => setSkillDraft({ ...skillDraft, category: value })} placeholder="Frontend, Tools…" required /><Field label="DISPLAY ORDER" type="number" min="1" value={skillDraft.order} onChange={(value) => setSkillDraft({ ...skillDraft, order: value })} /></div><div className="admin-form-actions"><span>Lower numbers appear first.</span><button className="button button-primary" type="submit"><Save size={15} /> Save skill</button></div></form>}
    <div className="admin-panel data-table"><div className="table-heading"><span>SKILL</span><span>CATEGORY</span><span>ORDER</span><span>ACTIONS</span></div>{skills.slice().sort((a, b) => a.order - b.order).map((skill) => <div className="table-row" key={skill.id}><strong>{skill.name}</strong><span className="tag">{skill.category}</span><span>{skill.order}</span><div className="row-actions"><button onClick={() => beginSkillEdit(skill)}>Edit</button><button className="danger-action" onClick={() => window.confirm(`Remove ${skill.name}?`) && saveAction(() => deleteSkill(skill.id), 'Skill removed.')}>Delete</button></div></div>)}{!skills.length && <p className="admin-empty">No skills yet. Add the first one above.</p>}</div>
  </>;

  const beginProjectEdit = (project) => setProjectDraft({ ...project, technologies: (project.technologies || []).join(', ') });
  const saveProjectDraft = (event) => {
    event.preventDefault();
    if (!projectDraft.title.trim() || !projectDraft.description.trim()) return notify('Project title and description are required.', 'error');
    if (!isValidOptionalUrl(projectDraft.github) || !isValidOptionalUrl(projectDraft.demo)) return notify('Project links must use a valid http:// or https:// URL.', 'error');
    const payload = { ...projectDraft, technologies: projectDraft.technologies.split(',').map((technology) => technology.trim()).filter(Boolean) };
    saveAction(() => projectDraft.id ? editProject(projectDraft.id, payload) : addProject(payload), projectDraft.id ? 'Project updated.' : 'Project added.');
    setProjectDraft(null);
  };
  const renderProjects = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">BUILD YOUR BODY OF WORK</p><h1>Projects<span>.</span></h1><p>Publish projects, set the homepage feature and keep your links current.</p></div><button className="button button-primary" onClick={() => setProjectDraft(blankProject())}><Plus size={16} /> Add project</button></div>
    {projectDraft && <form className="admin-panel compact-editor project-editor" onSubmit={saveProjectDraft}>
      <div className="editor-title"><h2>{projectDraftIsNew ? 'New project' : 'Edit project'}</h2><button type="button" className="icon-button" onClick={() => setProjectDraft(null)} aria-label="Close editor"><X size={17} /></button></div>
      <div className="form-grid"><Field label="PROJECT TITLE" value={projectDraft.title} onChange={(value) => setProjectDraft({ ...projectDraft, title: value })} required autoFocus /><Field label="CATEGORY" value={projectDraft.category} onChange={(value) => setProjectDraft({ ...projectDraft, category: value })} placeholder="Web, Concept…" /><TextArea label="DESCRIPTION" value={projectDraft.description} onChange={(value) => setProjectDraft({ ...projectDraft, description: value })} rows={3} /><Field label="TECHNOLOGIES · COMMA SEPARATED" value={projectDraft.technologies} onChange={(value) => setProjectDraft({ ...projectDraft, technologies: value })} placeholder="React, CSS, Figma" /><Field label="GITHUB URL" value={projectDraft.github} onChange={(value) => setProjectDraft({ ...projectDraft, github: value })} placeholder="https://github.com/you/project" /><Field label="LIVE DEMO URL" value={projectDraft.demo} onChange={(value) => setProjectDraft({ ...projectDraft, demo: value })} placeholder="https://project.example" /></div>
      <div className="project-image-edit"><ImageControl value={projectDraft.image} onChange={(image) => setProjectDraft({ ...projectDraft, image })} onError={(message) => notify(message, 'error')} /><span>Project artwork (optional)</span></div>
      <div className="check-row"><label><input type="checkbox" checked={projectDraft.featured} onChange={(event) => setProjectDraft({ ...projectDraft, featured: event.target.checked })} /> Feature on homepage</label><label><input type="checkbox" checked={projectDraft.published} onChange={(event) => setProjectDraft({ ...projectDraft, published: event.target.checked })} /> Published</label></div>
      <div className="admin-form-actions"><span>Unpublished projects stay private to this dashboard.</span><button className="button button-primary" type="submit"><Save size={15} /> Save project</button></div>
    </form>}
    <div className="admin-project-list">{projects.map((project) => <article className="admin-project-item" key={project.id}><div className="admin-project-thumb">{project.image ? <img src={project.image} alt="" /> : <FolderKanban size={20} />}</div><div className="admin-project-summary"><strong>{project.title}</strong><span>{project.category || 'Uncategorised'} · {(project.technologies || []).join(', ') || 'No technologies added'}</span></div><div className="project-badges">{project.featured && <span className="featured-badge">Featured</span>}<span className={`publish-badge ${project.published ? 'published' : ''}`}>{project.published ? 'Published' : 'Draft'}</span></div><div className="row-actions"><button onClick={() => beginProjectEdit(project)}>Edit</button><button className="danger-action" onClick={() => window.confirm(`Permanently delete “${project.title}”?`) && saveAction(() => deleteProject(project.id), 'Project deleted.')}>Delete</button></div></article>)}{!projects.length && <div className="admin-panel admin-empty">Your project list is clear. Add a project to get started.</div>}</div>
  </>;

  const handleCredentialsSubmit = async (event) => {
    event.preventDefault();
    const currentPassword = credentialsForm.currentPassword;
    const newUsername = credentialsForm.newUsername.trim();
    const newPassword = credentialsForm.newPassword;
    const confirmPassword = credentialsForm.confirmPassword;

    setCredentialsStatus({ loading: false, error: '', success: '' });
    if (!currentPassword) {
      setCredentialsStatus({ loading: false, error: 'Enter your current password to confirm changes.', success: '' });
      return;
    }
    if (!/^[A-Za-z0-9._@-]{3,50}$/u.test(newUsername)) {
      setCredentialsStatus({ loading: false, error: 'Username must be 3–50 characters using letters, numbers, dots, underscores, hyphens, or @.', success: '' });
      return;
    }
    const changingUsername = newUsername !== adminUsername;
    const changingPassword = newPassword.length > 0;
    if (!changingUsername && !changingPassword) {
      setCredentialsStatus({ loading: false, error: 'Enter a new username or a new password to update.', success: '' });
      return;
    }
    if (changingPassword) {
      if (newPassword.length < 8 || newPassword.length > 128) {
        setCredentialsStatus({ loading: false, error: 'New password must be between 8 and 128 characters.', success: '' });
        return;
      }
      if (!/[A-Za-z]/u.test(newPassword) || !/[0-9]/u.test(newPassword)) {
        setCredentialsStatus({ loading: false, error: 'New password must include at least one letter and one number.', success: '' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setCredentialsStatus({ loading: false, error: 'New password and confirmation do not match.', success: '' });
        return;
      }
    }

    setCredentialsStatus({ loading: true, error: '', success: '' });
    try {
      const result = await updateAdminCredentials({
        currentPassword,
        newUsername,
        newPassword: changingPassword ? newPassword : '',
      });
      const updatedName = result.username || newUsername;
      setAdminUsername(updatedName);
      setCredentialsForm({ currentPassword: '', newUsername: updatedName, newPassword: '', confirmPassword: '' });
      const msg = result.message || 'Admin credentials updated successfully.';
      setCredentialsStatus({ loading: false, error: '', success: msg });
      notify('Admin username/password updated.');
    } catch (error) {
      const msg = error.message || 'Could not update credentials.';
      setCredentialsStatus({ loading: false, error: msg, success: '' });
      notify(msg, 'error');
    }
  };

  const renderSettings = () => <>
    <div className="admin-page-heading"><div><p className="eyebrow">MAKE IT FEEL LIKE YOU</p><h1>Settings<span>.</span></h1><p>Manage appearance, preview your portfolio, and update admin login credentials.</p></div></div>
    <section className="admin-panel settings-panel"><div className="settings-copy"><span className="eyebrow">APPEARANCE</span><h2>Choose your canvas</h2><p>The selected theme is saved and applied to your public portfolio.</p></div><div className="theme-options"><button className={settings.theme === 'dark' ? 'chosen' : ''} onClick={() => saveAction(() => update('settings', { ...settings, theme: 'dark' }), 'Dark theme selected.')}><Moon size={18} /> Dark <span>#0b0f14</span></button><button className={settings.theme === 'light' ? 'chosen' : ''} onClick={() => saveAction(() => update('settings', { ...settings, theme: 'light' }), 'Light theme selected.')}><Sun size={18} /> Light <span>#ffffff</span></button></div></section>
    <section className="admin-panel settings-panel settings-security-panel">
      <div className="settings-security-header">
        <div className="settings-copy">
          <span className="eyebrow">ADMIN ACCOUNT SECURITY</span>
          <h2><KeyRound size={18} /> Change username &amp; password</h2>
          <p>Credentials are hashed with scrypt on the server. Saving rotates your session token and signs out all other active sessions.</p>
        </div>
        <button type="button" className="subtle-action" onClick={() => setShowPasswords((current) => !current)}>
          {showPasswords ? <><EyeOff size={14} /> Hide passwords</> : <><Eye size={14} /> Show passwords</>}
        </button>
      </div>
      <form className="credentials-form" onSubmit={handleCredentialsSubmit}>
        <div className="form-grid">
          <Field
            label="CURRENT ADMIN USERNAME"
            value={adminUsername || 'Loading…'}
            onChange={() => { }}
            readOnly
            disabled
          />
          <Field
            label="NEW USERNAME"
            value={credentialsForm.newUsername}
            onChange={(value) => setCredentialsForm((current) => ({ ...current, newUsername: value }))}
            autoComplete="username"
            placeholder="Enter new username"
            minLength={3}
            maxLength={50}
            required
          />
          <Field
            label="CURRENT PASSWORD (REQUIRED)"
            type={showPasswords ? 'text' : 'password'}
            value={credentialsForm.currentPassword}
            onChange={(value) => setCredentialsForm((current) => ({ ...current, currentPassword: value }))}
            autoComplete="current-password"
            placeholder="Verify current password"
            required
          />
          <Field
            label="NEW PASSWORD (OPTIONAL)"
            type={showPasswords ? 'text' : 'password'}
            value={credentialsForm.newPassword}
            onChange={(value) => setCredentialsForm((current) => ({ ...current, newPassword: value }))}
            autoComplete="new-password"
            placeholder="Min 8 chars, letter + number"
            maxLength={128}
          />
          <Field
            label="CONFIRM NEW PASSWORD"
            type={showPasswords ? 'text' : 'password'}
            value={credentialsForm.confirmPassword}
            onChange={(value) => setCredentialsForm((current) => ({ ...current, confirmPassword: value }))}
            autoComplete="new-password"
            placeholder="Repeat new password"
            maxLength={128}
          />
        </div>
        {credentialsStatus.error && <p className="credentials-feedback is-error" role="alert">{credentialsStatus.error}</p>}
        {credentialsStatus.success && <p className="credentials-feedback is-success" role="status">{credentialsStatus.success}</p>}
        <div className="admin-form-actions">
          <span>Use a strong password (8+ characters with letters and numbers).</span>
          <button className="button button-primary" type="submit" disabled={credentialsStatus.loading}>
            <Save size={15} /> {credentialsStatus.loading ? 'Updating…' : 'Update credentials'}
          </button>
        </div>
      </form>
    </section>
    <section className="admin-panel settings-panel preview-panel"><div className="settings-copy"><span className="eyebrow">PUBLIC VIEW</span><h2>See it in the wild</h2><p>Open your portfolio in a new tab and check your latest edits.</p></div><Link className="button button-primary" to="/" target="_blank" rel="noopener noreferrer"><Eye size={16} /> Preview portfolio <ArrowUpRight size={16} /></Link></section>
    <p className="admin-security-footnote"><ShieldCheck size={15} /> Admin login, contact inbox, and portfolio content (profile photo, text, about, skills, projects, theme) are stored securely in MongoDB Atlas with scrypt hashing, HMAC-signed expiring tokens, rate limiting, and security headers.</p>
  </>;

  const contentByTab = { overview: renderOverview, profile: renderProfile, about: renderAbout, skills: renderSkills, projects: renderProjects, contact: () => <ContactMessages />, settings: renderSettings };
  const active = tabs.find((tab) => tab.id === activeTab);
  return <div className="admin-layout">
    <aside className={`admin-sidebar ${mobileSidebar ? 'sidebar-open' : ''}`}>
      <Link to="/" className="admin-brand"><span>MR<span>.</span></span><small>PORTFOLIO CONTROL</small></Link>
      <div className="sidebar-label">WORKSPACE</div><nav>{tabs.map(({ id, label, Icon }) => <button key={id} className={id === activeTab ? 'selected' : ''} onClick={() => { setActiveTab(id); setMobileSidebar(false); }}><Icon size={17} />{label}{id === 'projects' && <span className="sidebar-count">{projects.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><Link to="/" className="sidebar-public-link"><Eye size={16} /> View public site <ArrowUpRight size={13} /></Link><button onClick={signOut}><LogOut size={16} /> Sign out</button><div className="sidebar-user"><span className="sidebar-avatar">{profile.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><div><strong>{profile.name}</strong><small>Portfolio owner</small></div><button onClick={signOut} aria-label="Sign out"><LogOut size={15} /></button></div></div>
    </aside>
    <main className="admin-main"><header className="admin-topbar"><button className="admin-mobile-menu" onClick={() => setMobileSidebar(!mobileSidebar)}><LayoutDashboard size={17} /> Menu</button><div className="admin-breadcrumb">Studio <span>/</span> {active?.label}</div><div className="admin-topbar-right"><span className="admin-live-indicator"><i /> {syncStatus === 'saving' ? 'SAVING…' : syncStatus === 'error' ? 'SYNC ERROR' : 'MONGODB ATLAS'}</span><Link to="/" target="_blank" aria-label="Preview website"><ArrowUpRight size={18} /></Link></div></header><div className="admin-content">{contentByTab[activeTab]()}</div></main>
  </div>;
}
