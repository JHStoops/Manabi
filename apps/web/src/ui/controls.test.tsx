import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Link } from 'react-router-dom';
import { sakuraLight } from '../theme';
import { Button, Field } from './controls';

// IF-03, NFR-30, SDD section 9: shared controls.
const renderThemed = (ui: ReactElement) =>
  render(
    <ThemeProvider theme={sakuraLight}>
      <MemoryRouter>{ui}</MemoryRouter>
    </ThemeProvider>,
  );

describe('Button', () => {
  it('keeps variant off the DOM for every variant', () => {
    renderThemed(
      <>
        <Button variant="primary">a</Button>
        <Button variant="secondary">b</Button>
        <Button variant="quiet">c</Button>
        <Button>d</Button>
      </>,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    buttons.forEach((b) => expect(b.hasAttribute('variant')).toBe(false));
  });

  it('styles variants differently and defaults to primary', () => {
    renderThemed(
      <>
        <Button>default</Button>
        <Button variant="primary">primary</Button>
        <Button variant="secondary">secondary</Button>
        <Button variant="quiet">quiet</Button>
      </>,
    );
    const css = (name: string) => screen.getByRole('button', { name }).className;
    expect(css('default')).toBe(css('primary'));
    expect(css('secondary')).not.toBe(css('primary'));
    expect(css('quiet')).not.toBe(css('primary'));
    const primary = getComputedStyle(screen.getByRole('button', { name: 'primary' }));
    expect(primary.minHeight).toBe('44px');
    expect(primary.fontWeight).toBe('700');
    expect(
      getComputedStyle(screen.getByRole('button', { name: 'quiet' })).textDecoration,
    ).toContain('underline');
    // Quiet opts out of the ledge that secondary keeps.
    const shadow = (name: string) =>
      getComputedStyle(screen.getByRole('button', { name })).boxShadow;
    expect(shadow('quiet')).toBe('none');
    expect(shadow('secondary')).not.toBe('none');
  });

  it('renders as a link through withComponent without a variant attribute', () => {
    const LinkButton = Button.withComponent(Link);
    renderThemed(
      <LinkButton to="/x" variant="secondary">
        go
      </LinkButton>,
    );
    const link = screen.getByRole('link', { name: 'go' });
    expect(link.getAttribute('href')).toBe('/x');
    expect(link.hasAttribute('variant')).toBe(false);
  });
});

describe('Field', () => {
  it('labels the input and passes props through', () => {
    renderThemed(<Field label="Email" type="email" placeholder="you@x" required />);
    const input = screen.getByLabelText('Email');
    expect(input.getAttribute('type')).toBe('email');
    expect(input.getAttribute('placeholder')).toBe('you@x');
    expect((input as HTMLInputElement).required).toBe(true);
  });
});
