import { describe, expect, test } from 'vitest'
import {
  distanceFormatter,
  distanceFormatterNm,
  distanceFormatterKm,
  distanceInNM,
  emailIndication,
  formatPhone,
  infoOrEmpty,
  membershipType,
  phoneGetter,
  UNKNOWN_DISTANCE,
} from '../src/lib/utils.mts';

test('type', async () => {
  expect(membershipType({ type: 'Honorary' })).toBe('You are an Elder Gaffer or other honorary member');
  expect(membershipType({ type: 'Single', payment: 'Direct Debit' })).toBe('Your membership type is Single and you pay by Direct Debit.');
  expect(membershipType({ type: 'Junior', yob: 1963, payment: 'Direct Debit' })).toBe('Your membership type is Junior and you pay by Direct Debit but we have your year of birth recorded as 1963 so you should change to Single or Family membership.');
  expect(membershipType({ type: 'Junior', yob: 2010, payment: 'Direct Debit' })).toBe('Your membership type is Junior and you pay by Direct Debit.');
});

describe('utility formatters', () => {
  test('email and information indications', () => {
    expect(emailIndication({ email: 'member@example.com' })).toBe('The OGA will email you at member@example.com.');
    expect(emailIndication({ email: '' })).toContain("haven't provided");
    expect(infoOrEmpty('boat name', ' Bluebird ')).toBe('Your boat name is recorded as Bluebird.');
    expect(infoOrEmpty('boat name', '   ')).toBe("We don't have a boat name on record.");
  });

  test('phone formatting', () => {
    expect(formatPhone({ valid: true, countryCode: 44, number: { national: '020 1234', international: '+44 20 1234' } })).toBe('020 1234');
    expect(formatPhone({ valid: true, countryCode: 33, number: { national: '06', international: '+33 6' } })).toBe('+33 6');
    expect(formatPhone(undefined)).toBeUndefined();

    expect(phoneGetter({ row: { mobile: '', telephone: '' } })).toBe('');
    expect(phoneGetter({ row: { mobile: 'member@example.com', telephone: '' } })).toBe('member@example.com');
    expect(phoneGetter({ row: { mobile: '', telephone: '+442012341234' } })).toContain('020');
  });

  test('distance formatters', () => {
    expect(distanceInNM(undefined, { lat: 1, lng: 1 })).toBe(UNKNOWN_DISTANCE);
    expect(distanceInNM({ lat: 1, lng: 1 }, undefined)).toBe(UNKNOWN_DISTANCE);
    expect(distanceInNM({ lat: 51.5, lng: -0.1 }, { lat: 51.5, lng: -0.1 })).toBe(0);
    expect(distanceFormatter(UNKNOWN_DISTANCE)).toBe('?');
    expect(distanceFormatter(12, 'm')).toBe('12 m')
    expect(distanceFormatterNm(12)).toBe('12 nm');
    expect(distanceFormatterNm(0)).toBe('0 nm');
    expect(distanceFormatterKm(12)).toBe('12 km');
    expect(distanceFormatterKm(0)).toBe('0 km');
  });
});
