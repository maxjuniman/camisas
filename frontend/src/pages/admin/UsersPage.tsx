import { FormEvent, useEffect, useState } from 'react';
import styled from 'styled-components';
import { useAuth } from '../../auth/AuthContext';
import { useDialog } from '../../components/dialog';
import { Button, Field, Input, Notice } from '../../components/ui';
import { api } from '../../services/api';

type AdminUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

const emptyForm = { name: '', email: '', password: '' };

export function UsersPage() {
  const { user: current } = useAuth();
  const dialog = useDialog();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const { data } = await api.get<AdminUser[]>('/admin/users');
    setUsers(data);
  }

  useEffect(() => {
    void load().catch((reason: Error) => setError(reason.message));
  }, []);

  function edit(user: AdminUser) {
    setEditingId(user.id);
    setForm({ name: user.name, email: user.email, password: '' });
    setMessage('');
    setError('');
  }

  function cancel() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      if (editingId) {
        await api.patch(`/admin/users/${editingId}`, {
          name: form.name.trim(),
          email: form.email.trim(),
          ...(form.password ? { password: form.password } : {}),
        });
        setMessage('Usuário atualizado.');
      } else {
        await api.post('/admin/users', {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        setMessage('Usuário criado.');
      }
      cancel();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível salvar o usuário.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(user: AdminUser) {
    if (!(await dialog.confirm(`Excluir o usuário ${user.name}?`))) return;
    setError('');
    try {
      await api.delete(`/admin/users/${user.id}`);
      if (editingId === user.id) cancel();
      setMessage('Usuário excluído.');
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível excluir.');
    }
  }

  return (
    <section>
      <h1>Usuários</h1>
      <p>Quem está nesta lista entra no painel com e-mail e senha.</p>
      <Form onSubmit={submit}>
        <Field>
          Nome
          <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </Field>
        <Field>
          E-mail
          <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
        </Field>
        <Field>
          Senha
          <Input
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            required={!editingId}
            placeholder={editingId ? 'Em branco mantém a senha atual' : ''}
          />
        </Field>
        <Actions>
          <Button type="submit" disabled={saving}>{editingId ? 'Salvar' : 'Adicionar'}</Button>
          {editingId ? <Button type="button" $tone="ghost" onClick={cancel}>Cancelar</Button> : null}
        </Actions>
      </Form>
      {message ? <Notice $kind="ok">{message}</Notice> : null}
      {error ? <Notice $kind="error">{error}</Notice> : null}
      <table>
        <thead>
          <tr>
            <th>Nome</th>
            <th>E-mail</th>
            <th>Desde</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.name}{user.id === current?.id ? ' · você' : ''}</td>
              <td>{user.email}</td>
              <td>{new Date(user.createdAt).toLocaleDateString('pt-BR')}</td>
              <td>
                <TextButton type="button" onClick={() => edit(user)}>Editar</TextButton>
                <TextButton type="button" onClick={() => void remove(user)} disabled={user.id === current?.id}>Excluir</TextButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const Form = styled.form`
  display: grid;
  gap: 10px;
  max-width: 420px;
`;

const Actions = styled.div`
  display: flex;
  gap: 8px;
`;

const TextButton = styled.button`
  background: none;
  border: 0;
  margin-right: 10px;
  text-decoration: underline;
  cursor: pointer;
  &:disabled { opacity: 0.4; cursor: not-allowed; text-decoration: none; }
`;
