import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Badge from '../components/common/Badge';
import HealthGauge from '../components/common/HealthGauge';
import MarkdownMessage from '../components/common/MarkdownMessage';
import Login from '../pages/Login';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { buildCsvString } from '../utils/exportCsv';
import { getInitials, describeActivity } from '../utils/formatters';

const mockLogin = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    isAuthenticated: false,
    user: null,
    loading: false,
  }),
}));

describe('SprintDesk Frontend UI & Utility Tests', () => {
  it('renders semantic Badge labels and status styling', () => {
    render(<Badge value="Critical">Critical</Badge>);
    const badge = screen.getByText('Critical');
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain('text-red-700');
  });

  it('renders HealthGauge score and status band accurately', () => {
    render(<HealthGauge score={85} status="Healthy" />);
    expect(screen.getByText('85')).toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
  });

  it('switches between Admin Login and Member Login and validates required fields', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /sign in as admin/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /member login/i }));
    expect(screen.getByRole('button', { name: /sign in as member/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in as member/i }));
    expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('blocks login submission and flags invalid email formats on the Login page', () => {
    mockLogin.mockClear();
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText(/work email/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    const submitBtn = screen.getByRole('button', { name: /sign in as admin/i });

    fireEvent.change(passwordInput, { target: { value: 'Password123!' } });

    for (const badEmail of ['invalid-email', 'user@@gmail.com', 'user@gmail.c', 'user@gmail..com', 'user@gmail.123']) {
      fireEvent.change(emailInput, { target: { value: badEmail } });
      fireEvent.click(submitBtn);
      expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    }

    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('generates RFC-4180 escaped CSV and neutralizes formula injection', () => {
    const csv = buildCsvString(
      [
        { label: 'Title', key: 'title' },
        { label: 'Notes', key: 'notes' },
      ],
      [
        { title: 'Fix "webhook", timeout', notes: '=SUM(A1:A5)' },
      ]
    );
    expect(csv).toContain('"Fix ""webhook"", timeout"');
    expect(csv).toContain("'=SUM(A1:A5)");
  });

  it('formats user initials and backend activity log descriptions accurately', () => {
    expect(getInitials('Ayush Annasaheb Khatode')).toBe('AK');
    expect(getInitials('anujaaa')).toBe('AN');

    const msg = describeActivity({
      action: 'COMMENT_ADDED',
      entityType: 'Bug',
      actor: { name: 'Ayush' },
      metadata: { title: 'Webhook timeout' },
    });
    expect(msg).toBe('Ayush commented on "Webhook timeout"');
  });

  it('toggles dark mode class on document root and persists to localStorage', () => {
    localStorage.removeItem('sprintdesk_theme');
    document.documentElement.classList.remove('dark');

    function ThemeProbe() {
      const { theme, toggleTheme } = useTheme();
      return (
        <button type="button" onClick={toggleTheme}>
          Theme: {theme}
        </button>
      );
    }

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    const btn = screen.getByRole('button', { name: /theme: light/i });
    fireEvent.click(btn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('sprintdesk_theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /theme: dark/i })).toBeInTheDocument();
  });

  it('renders formatted Markdown headings, bold text, inline code, and lists cleanly', () => {
    render(
      <MarkdownMessage
        content={'### Sprint Summary\n- Fix **Webhook Timeout** using `PATCH /api/bugs/:id/status`'}
      />
    );
    expect(screen.getByText('Sprint Summary')).toBeInTheDocument();
    expect(screen.getByText('Webhook Timeout')).toBeInTheDocument();
    expect(screen.getByText('PATCH /api/bugs/:id/status')).toBeInTheDocument();
  });
});
