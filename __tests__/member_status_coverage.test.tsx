// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('../src/UpdateConsent', () => ({
  default: ({ member }: { member: { firstname: string } }) => <span>Consent for {member.firstname}</span>,
}));

import MemberStatus from '../src/MemberStatus';

afterEach(cleanup);

describe('MemberStatus', () => {
  test.each([
    ['Deceased', false, /indicate that Ada has died/],
    ['Not Renewing', false, /not intending to renew/],
    ['Left OGA', false, /no-longer a member/],
    ['Current', true, /entry will be as shown below/],
    ['Current', false, /would be as shown below/],
  ])('shows the single-member message for %s with consent %s', (status, GDPR, message) => {
    render(<MemberStatus
      firstname="Ada"
      memberNo={42}
      members={[{ id: 1, firstname: 'Ada', lastname: 'Lovelace', status, GDPR }]}
    />);
    expect(screen.getByText(message)).toBeInTheDocument();
  });

  test('shows each household member visibility and consent status', () => {
    render(<MemberStatus
      firstname="Ada"
      memberNo={42}
      members={[
        { id: 1, firstname: 'Ada', lastname: 'Lovelace', salutation: 'Ms', status: 'Not Renewing', GDPR: false },
        { id: 2, firstname: 'Grace', lastname: 'Hopper', status: 'Left OGA', GDPR: true },
        { id: 3, firstname: 'Katherine', lastname: 'Johnson', status: 'Deceased', GDPR: false },
        { id: 4, firstname: 'Dorothy', lastname: 'Vaughan', status: 'Current', GDPR: true },
        { id: 5, firstname: 'Mary', lastname: 'Jackson', status: 'Current', GDPR: false },
      ]}
    />);

    expect(screen.getByText('Ada, membership 42 includes the following people:')).toBeInTheDocument();
    expect(screen.getByText('Not in Yearbook - will be leaving the OGA')).toBeInTheDocument();
    expect(screen.getByText('Not in Yearbook - left OGA')).toBeInTheDocument();
    expect(screen.getByText('Not in Yearbook - sadly departed')).toBeInTheDocument();
    expect(screen.getByText('Not in Yearbook - consent not given')).toBeInTheDocument();
    expect(screen.getByText('will be in the next printed Yearbook')).toBeInTheDocument();
    expect(screen.getByText('Not listed in the members area - left OGA')).toBeInTheDocument();
    expect(screen.getByText('Not listed in the members area - sadly departed')).toBeInTheDocument();
    expect(screen.getByText('shown')).toBeInTheDocument();
    expect(screen.getAllByText('Not shown - consent not given')).toHaveLength(2);
    expect(screen.getByText('Consent for Ada')).toBeInTheDocument();
  });
});
