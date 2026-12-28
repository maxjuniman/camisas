import { FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { Button, Field, Input, Notice } from '../../components/ui';
import logo from '../../img/logo.jpeg';
import { storeConfig } from '../../config/store';
import { api } from '../../services/api';
import { useAuth } from '../../auth/AuthContext';

export function LoginPage() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/admin" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      await api.post('/auth/login', { email, password });
      await refresh();
      navigate('/admin');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Falha no login.');
    }
  }

  return (
    <Screen>
      <form onSubmit={submit}>
        <img src={logo} alt={storeConfig.name} />
        <h1>Entrar no painel</h1>
        <Field>E-mail<Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
        <Field>
          Senha
          <Password>
            <PasswordInput
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
            <Toggle
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              <Eye off={showPassword} />
            </Toggle>
          </Password>
        </Field>
        {error ? <Notice $kind="error">{error}</Notice> : null}
        <Button type="submit">Entrar</Button>
      </form>
    </Screen>
  );
}

const Screen = styled.main`
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: ${({ theme }) => theme.ink};
  color: ${({ theme }) => theme.paper};
  form { width: min(420px, calc(100% - 32px)); display: grid; gap: 14px; }
  form label { color: #D6DEE8; }
  h1 { font-family: ${({ theme }) => theme.display}; font-size: 56px; text-transform: uppercase; line-height: 0.9; }
  img { width: 180px; background: ${({ theme }) => theme.white}; }
  input { background: transparent; color: ${({ theme }) => theme.paper}; }
`;

const Password = styled.span`
  position: relative;
  display: block;
`;

const PasswordInput = styled(Input)`
  padding-right: 44px;
`;

const Toggle = styled.button`
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.paper};
  cursor: pointer;
`;

function Eye({ off }: { off: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}
