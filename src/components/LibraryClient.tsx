import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export type LibraryBook = {
  id: number;
  title: string;
  isbn: string;
  totalCopies: number;
  availableCopies: number;
  author: string;
  authorId: number;
  category: string;
  categoryId: number;
  favorite?: boolean;
  image?: string | null;
};

export type OptionItem = {
  id: number;
  name: string;
};

type Modal = 'add' | 'edit' | 'delete' | 'account' | null;

function resizeImageToDataUrl(file: File, maxWidth = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function LibraryClient({
  books,
  authors,
  categories,
  user,
  onRefresh,
  onToggleFavorite,
  onSaveCover,
  onUpdateUser,
}: {
  books: LibraryBook[];
  authors: OptionItem[];
  categories: OptionItem[];
  user: { name: string; username: string; avatar?: string | null };
  onRefresh: () => Promise<void> | void;
  onToggleFavorite: (bookId: number) => void;
  onSaveCover: (bookId: number, dataUrl: string) => void;
  onUpdateUser: (next: {
    name: string;
    username: string;
    avatar?: string | null;
  }) => void;
}) {
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [selected, setSelected] = useState<LibraryBook | null>(null);
  const [coverFileName, setCoverFileName] = useState('');
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [avatarFileName, setAvatarFileName] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalMessage, setModalMessage] = useState<{ ok: boolean; text: string }>({
    ok: false,
    text: '',
  });
  const navigate = useNavigate();

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return books.filter(
      (book) =>
        (!favoritesOnly || book.favorite) &&
        (!term ||
          `${book.title} ${book.author} ${book.category} ${book.isbn}`
            .toLowerCase()
            .includes(term)),
    );
  }, [books, favoritesOnly, query]);

  function openModal(next: Modal, book: LibraryBook | null = null) {
    setSelected(book);
    setCoverFileName('');
    setCoverPreview(null);
    setAvatarFileName('');
    setAvatarPreview(next === 'account' ? user.avatar || null : null);
    setModalMessage({ ok: false, text: '' });
    setModal(next);
  }

  function close() {
    setModal(null);
    setSelected(null);
    setCoverFileName('');
    setCoverPreview(null);
    setAvatarFileName('');
    setAvatarPreview(null);
    setModalMessage({ ok: false, text: '' });
  }

  async function handleCoverChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFileName(file.name);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 420);
      setCoverPreview(dataUrl);
    } catch {
      setModalMessage({ ok: false, text: 'Could not process that image file.' });
    }
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFileName(file.name);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 200);
      setAvatarPreview(dataUrl);
    } catch {
      setModalMessage({ ok: false, text: 'Could not process that profile picture.' });
    }
  }

  async function resolveAuthorId(authorName: string): Promise<number> {
    const trimmed = authorName.trim();
    const existing = authors.find(
      (a) => a.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) return existing.id;
    const res = await api.post('/authors', { name: trimmed });
    return res.data.id;
  }

  async function resolveCategoryId(categoryName: string): Promise<number> {
    const trimmed = categoryName.trim();
    const existing = categories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) return existing.id;
    const res = await api.post('/categories', { name: trimmed });
    return res.data.id;
  }

  async function handleSaveBook(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setModalMessage({ ok: false, text: '' });

    const formData = new FormData(e.currentTarget);
    const title = String(formData.get('title') || '').trim();
    const authorName = String(formData.get('author') || '').trim();
    const categoryName = String(formData.get('category') || '').trim() || 'General';
    const isbn =
      String(formData.get('isbn') || '').trim() ||
      `ISBN-${Date.now().toString().slice(-8)}`;
    const totalCopies = Math.max(1, Number(formData.get('totalCopies') || 1));

    try {
      const [authorId, categoryId] = await Promise.all([
        resolveAuthorId(authorName),
        resolveCategoryId(categoryName),
      ]);

      const payload = {
        title,
        isbn,
        authorId,
        categoryId,
        totalCopies,
        availableCopies:
          modal === 'edit' && selected
            ? Math.min(selected.availableCopies, totalCopies)
            : totalCopies,
      };

      let savedId: number | undefined;
      if (modal === 'edit' && selected) {
        const res = await api.patch(`/books/${selected.id}`, payload);
        savedId = res.data?.id ?? selected.id;
      } else {
        const res = await api.post('/books', payload);
        savedId = res.data?.id;
      }

      if (savedId && coverPreview) {
        onSaveCover(savedId, coverPreview);
      }

      await onRefresh();
      close();
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      const text = Array.isArray(apiMsg)
        ? apiMsg.join(', ')
        : apiMsg || 'Could not save book. Please check the fields and try again.';
      setModalMessage({ ok: false, text });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBook() {
    if (!selected) return;
    setSaving(true);
    try {
      await api.delete(`/books/${selected.id}`);
      await onRefresh();
      close();
    } catch (err: any) {
      const apiMsg = err?.response?.data?.message;
      setModalMessage({
        ok: false,
        text: Array.isArray(apiMsg) ? apiMsg.join(', ') : apiMsg || 'Delete failed.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleSaveAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = String(formData.get('name') || '').trim() || user.name;
    const username =
      String(formData.get('username') || '').trim() || user.username;
    onUpdateUser({ name, username, avatar: avatarPreview });
    close();
  }

  function handleLogout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
    navigate('/login');
  }

  return (
    <main className="library-page">
      <header className="library-header">
        <Link to="/library" className="small-logo">
          booked.
        </Link>
        <div className="search-control">
          <input
            aria-label="Search books"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="search here"
          />
          <img
            src="/booked/46da2b57704b5b49.svg"
            alt=""
            width={16}
            height={16}
          />
        </div>
        <div className="filter-wrap">
          <button
            type="button"
            className="filter-button"
            onClick={() => setFilterOpen((open) => !open)}
          >
            filter{' '}
            <img
              src="/booked/6c0fdb5b1d4e917e.svg"
              alt=""
              width={16}
              height={16}
            />
          </button>
          {filterOpen && (
            <div className="filter-menu">
              <button
                type="button"
                className={!favoritesOnly ? 'active' : ''}
                onClick={() => {
                  setFavoritesOnly(false);
                  setFilterOpen(false);
                }}
              >
                All books
              </button>
              <button
                type="button"
                className={favoritesOnly ? 'active' : ''}
                onClick={() => {
                  setFavoritesOnly(true);
                  setFilterOpen(false);
                }}
              >
                Favorites
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="primary-button add-button"
          onClick={() => openModal('add')}
        >
          + add book
        </button>
        <div className="account-wrap">
          <button
            type="button"
            className="avatar-button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-label="Account menu"
            style={{
              width: 64,
              height: 64,
              borderRadius: '999px',
              background: user.avatar ? 'transparent' : '#3d46a5',
              color: '#fff',
              fontWeight: 700,
              fontSize: '1.25rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: 'none',
              padding: 0,
              overflow: 'hidden',
              cursor: 'pointer',
            }}
          >
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={`${user.name} profile`}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              (user.name?.[0] || 'U').toUpperCase()
            )}
          </button>
          {accountOpen && (
            <div className="account-menu">
              <strong>{user.name}</strong>
              <span>@{user.username}</span>
              <button
                type="button"
                onClick={() => {
                  openModal('account');
                  setAccountOpen(false);
                }}
              >
                Edit Account
              </button>
              <button type="button" onClick={handleLogout}>
                Log out
              </button>
            </div>
          )}
        </div>
      </header>

      {visible.length ? (
        <section className="book-grid" aria-label="Your books">
          {visible.map((book) => (
            <article className="book-card" key={book.id}>
              <div className="book-actions">
                <button
                  type="button"
                  aria-label={
                    book.favorite
                      ? 'Remove from favorites'
                      : 'Add to favorites'
                  }
                  onClick={() => onToggleFavorite(book.id)}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill={book.favorite ? '#e11d48' : 'none'}
                    stroke={book.favorite ? '#e11d48' : '#7ec2ff'}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ transition: 'fill 0.15s ease, stroke 0.15s ease' }}
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label={`Edit ${book.title}`}
                  onClick={() => openModal('edit', book)}
                >
                  <img
                    src="/booked/863ae5bf9995090a.svg"
                    alt=""
                    width={19}
                    height={19}
                  />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${book.title}`}
                  onClick={() => openModal('delete', book)}
                >
                  <img
                    src="/booked/423dec0921015c44.svg"
                    alt=""
                    width={18}
                    height={18}
                  />
                </button>
              </div>
              <Link
                to={`/library/${book.id}`}
                className="cover-link"
                style={{ background: 'transparent', boxShadow: 'none' }}
              >
                {book.image ? (
                  <img
                    src={book.image}
                    alt={`${book.title} cover`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      background: 'transparent',
                    }}
                  />
                ) : (
                  <span className="empty-cover">booked.</span>
                )}
              </Link>
              <h2>{book.title}</h2>
              <p>{book.author}</p>
            </article>
          ))}
        </section>
      ) : (
        <div className="empty-state">
          <h2>
            {query || favoritesOnly
              ? 'No matching books'
              : 'Your shelf is ready'}
          </h2>
          <p>
            {query || favoritesOnly
              ? 'Try another search or filter.'
              : 'Add your first book to begin your collection.'}
          </p>
          {!query && !favoritesOnly && (
            <button
              type="button"
              className="primary-button"
              onClick={() => openModal('add')}
            >
              + add book
            </button>
          )}
        </div>
      )}

      {(modal === 'add' || modal === 'edit') && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && close()}
        >
          <form onSubmit={handleSaveBook} className="glass-modal book-modal">
            <h2>
              <span>+</span> {modal === 'edit' ? 'Edit Book' : 'Add new book'}
            </h2>
            <input
              name="title"
              defaultValue={selected?.title ?? ''}
              placeholder="Title"
              required
            />
            <input
              name="author"
              list="author-options"
              defaultValue={selected?.author ?? ''}
              placeholder="Author"
              required
            />
            <datalist id="author-options">
              {authors.map((a) => (
                <option key={a.id} value={a.name} />
              ))}
            </datalist>
            <input
              name="category"
              list="category-options"
              defaultValue={selected?.category ?? ''}
              placeholder="Category (e.g. Fiction, Sci-Fi)"
              required
            />
            <datalist id="category-options">
              {categories.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
            <input
              name="isbn"
              defaultValue={selected?.isbn ?? ''}
              placeholder="ISBN (e.g. 9780140449136)"
              required
            />
            <input
              name="totalCopies"
              type="number"
              min={1}
              defaultValue={selected?.totalCopies ?? 1}
              placeholder="Total Copies"
            />
            <label
              className="file-control"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <input
                name="cover"
                type="file"
                accept="image/*"
                onChange={handleCoverChange}
              />
              {coverFileName ||
                (modal === 'edit' ? 'Edit Cover Photo' : 'Upload Cover Photo')}
            </label>
            <button
              className="primary-button"
              type="submit"
              disabled={saving}
            >
              {saving ? 'saving...' : 'confirm'}
            </button>
            {modalMessage.text && (
              <p
                className={`modal-message ${
                  modalMessage.ok ? 'success' : 'error'
                }`}
              >
                {modalMessage.text}
              </p>
            )}
          </form>
        </div>
      )}

      {modal === 'delete' && selected && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && close()}
        >
          <div className="glass-modal delete-modal">
            <img
              className="trash-icon"
              src="/booked/b60e3b72bb19e8a0.svg"
              alt=""
              width={40}
              height={40}
            />
            <h2>Delete Book</h2>
            <p>
              You are going to delete <strong>{selected.title}</strong>.{' '}
              <strong>Are you sure?</strong>
            </p>
            <div>
              <button
                type="button"
                className="secondary-button"
                onClick={close}
              >
                No, Keep it
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={handleDeleteBook}
                disabled={saving}
              >
                {saving ? 'Deleting...' : 'Confirm'}
              </button>
            </div>
            {modalMessage.text && (
              <p className="modal-message error">{modalMessage.text}</p>
            )}
          </div>
        </div>
      )}

      {modal === 'account' && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && close()}
        >
          <form onSubmit={handleSaveAccount} className="glass-modal account-modal">
            <h2>Edit Account</h2>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '999px',
                  background: avatarPreview ? 'transparent' : '#3d46a5',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Profile preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  (user.name?.[0] || 'U').toUpperCase()
                )}
              </div>
            </div>
            <label
              className="file-control"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <input
                name="avatar"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
              />
              {avatarFileName || 'Upload Profile Picture'}
            </label>
            <input
              name="name"
              defaultValue={user.name}
              placeholder="Name"
              required
            />
            <input
              name="username"
              defaultValue={user.username}
              placeholder="Username"
              required
            />
            {modalMessage.text && (
              <p className="modal-message error">{modalMessage.text}</p>
            )}
            <button type="submit" className="primary-button">
              confirm
            </button>
          </form>
        </div>
      )}
    </main>
  );
}