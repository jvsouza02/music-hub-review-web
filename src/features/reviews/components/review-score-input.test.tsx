import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ReviewScoreInput } from './review-score-input';

describe('ReviewScoreInput', () => {
  it('renders all eleven score options', () => {
    render(
      <ReviewScoreInput
        name="score"
        value={3}
        onChange={vi.fn()}
        onBlur={vi.fn()}
      />,
    );

    expect(screen.getByRole('group', { name: 'Sua nota' })).toBeInTheDocument();

    expect(screen.getAllByRole('radio')).toHaveLength(11);
  });

  it('marks the current score as selected', () => {
    render(
      <ReviewScoreInput
        name="score"
        value={3}
        onChange={vi.fn()}
        onBlur={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('radio', { name: 'Nota 3,0 de 5' }),
    ).toBeChecked();
  });

  it('allows selecting zero', () => {
    const onChange = vi.fn();

    render(
      <ReviewScoreInput
        name="score"
        value={3}
        onChange={onChange}
        onBlur={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole('radio', { name: 'Nota 0,0 de 5' }),
    );

    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('allows selecting half-point values', () => {
    const onChange = vi.fn();

    render(
      <ReviewScoreInput
        name="score"
        value={3}
        onChange={onChange}
        onBlur={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole('radio', { name: 'Nota 2,5 de 5' }),
    );

    expect(onChange).toHaveBeenCalledWith(2.5);
  });

  it('displays validation errors accessibly', () => {
    render(
        <ReviewScoreInput
        name="score"
        value={3}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        error="Selecione uma nota válida."
        />,
    );

    const error = screen.getByRole('alert');

    expect(error).toHaveTextContent('Selecione uma nota válida.');

    const radio = screen.getByRole('radio', {
        name: 'Nota 3,0 de 5',
    });

    const describedBy = radio
        .getAttribute('aria-describedby')
        ?.split(' ') ?? [];

    expect(describedBy).toContain(error.id);
    });

  it('disables all options when disabled', () => {
    render(
      <ReviewScoreInput
        name="score"
        value={3}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        disabled
      />,
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toBeDisabled();
    }
  });
});