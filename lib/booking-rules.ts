import { earliestCheckIn, formatDateSv, isValidDateString, todayInStockholm } from '@/lib/dates'

// Returns a Swedish error message, or null if the dates are acceptable
export function validateStayDates(checkIn: unknown, checkOut: unknown, now: Date = new Date()): string | null {
  if (!isValidDateString(checkIn) || !isValidDateString(checkOut)) {
    return 'Välj giltiga datum för in- och utcheckning.'
  }
  if (checkOut <= checkIn) {
    return 'Utcheckningen måste vara efter incheckningen.'
  }
  const earliest = earliestCheckIn(now)
  if (checkIn < earliest) {
    return `Bokning måste göras senast dagen före incheckning. Tidigaste incheckning är ${formatDateSv(earliest)}.`
  }
  return null
}

// A booking can be changed or cancelled online until the check-in day
export function isBookingEditable(checkIn: string, now: Date = new Date()): boolean {
  return checkIn > todayInStockholm(now)
}

export function getBaseUrl(requestOrigin: string): string {
  return (process.env.SITE_URL || requestOrigin).replace(/\/+$/, '')
}

export function manageUrlFor(baseUrl: string, token: string): string {
  return `${baseUrl}/bokning/${token}`
}
