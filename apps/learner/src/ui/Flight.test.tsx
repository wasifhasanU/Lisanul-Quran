import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegionFlight } from './Flight.tsx';

const nile = {
  name: 'The River Nile',
  about: 'A mother casts her child into the river.',
  number: 4,
  theme: { glow: '#154A47', ground: '#09211F', accent: '#8FC7C2' },
};

describe('flying on to the next place', () => {
  it('says where Hudhud is going, and in which language', () => {
    render(<RegionFlight to={nile} language="en" onDone={() => {}} />);
    expect(screen.getByText('The River Nile')).toBeTruthy();
    expect(screen.getByText(/Hudhud flies on/)).toBeTruthy();
    expect(screen.getByTestId('flight-done').textContent).toBe('Land here');
  });

  it('says it in Bangla for a Bangla learner, with Bangla numerals', () => {
    render(
      <RegionFlight to={{ ...nile, name: 'নীল নদ', about: '' }} language="bn" onDone={() => {}} />,
    );
    expect(screen.getByText('নীল নদ')).toBeTruthy();
    expect(screen.getByText(/হুদহুদ উড়ে চলল/)).toBeTruthy();
    expect(screen.getByText(/৪/)).toBeTruthy();
  });

  it('can be ended at once — nothing is lost by skipping it', async () => {
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(<RegionFlight to={nile} language="en" onDone={onDone} />);

    await user.click(screen.getByTestId('flight-done'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('lands by itself if it is left alone', () => {
    vi.useFakeTimers();
    try {
      const onDone = vi.fn();
      render(<RegionFlight to={nile} language="en" onDone={onDone} />);
      expect(onDone).not.toHaveBeenCalled();
      vi.advanceTimersByTime(8_000);
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
