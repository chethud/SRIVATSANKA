"""Dynamic event-year / month / day lists for WhatsApp (no hardcoded year)."""

from __future__ import annotations

import re
from calendar import month_name, monthrange
from datetime import date, datetime
from zoneinfo import ZoneInfo

EVENT_YEAR_HORIZON = 10  # current year through current+10 inclusive → 11 years
YEAR_PAGE_SIZE = 8
MONTH_PAGE_1 = tuple(range(1, 10))  # Jan–Sep + More
# WhatsApp list messages allow at most 10 rows (including "More").
DAY_PAGE_SIZE = 9
IST = ZoneInfo("Asia/Kolkata")


def today_ist() -> date:
    return datetime.now(IST).date()


def available_years(*, offset: int = 0) -> list[int]:
    start = today_ist().year + max(0, offset)
    end = today_ist().year + EVENT_YEAR_HORIZON
    return list(range(start, end + 1))


def year_list_rows(*, offset: int = 0) -> list[tuple[str, str, str]]:
    years = available_years(offset=offset)
    page = years[:YEAR_PAGE_SIZE]
    rows = [(f"event_year_{y}", str(y), "") for y in page]
    if len(years) > YEAR_PAGE_SIZE:
        rows.append(("event_year_more", "More Years", ""))
    return rows


def month_list_rows(*, page: int = 0) -> list[tuple[str, str, str]]:
    if page <= 0:
        rows = [(f"cal_month_{m:02d}", month_name[m], "") for m in MONTH_PAGE_1]
        rows.append(("cal_month_more", "More Months", ""))
        return rows
    return [(f"cal_month_{m:02d}", month_name[m], "") for m in range(10, 13)]


def days_in_month(year: int, month: int) -> int:
    return monthrange(year, month)[1]


def day_list_rows(*, year: int, month: int, page: int = 0) -> list[tuple[str, str, str]]:
    last = days_in_month(year, month)
    start = page * DAY_PAGE_SIZE + 1
    end = min(start + DAY_PAGE_SIZE - 1, last)
    rows = [(f"event_day_{d}", str(d), "") for d in range(start, end + 1)]
    if end < last:
        rows.append(("event_day_more", "More Dates", ""))
    return rows


def format_event_date(year: int, month: int, day: int) -> str:
    return f"{day} {month_name[month]} {year}"


def format_event_dates(year: int, month: int, days: list[int]) -> str:
    """Format one or more days in the same month (e.g. 14–15 March 2026)."""
    uniq = sorted({int(d) for d in days if isinstance(d, int) or str(d).isdigit()})
    if not uniq:
        return format_event_date(year, month, 1)
    if len(uniq) == 1:
        return format_event_date(year, month, uniq[0])
    consecutive = uniq == list(range(uniq[0], uniq[-1] + 1))
    if consecutive:
        return f"{uniq[0]}–{uniq[-1]} {month_name[month]} {year}"
    if len(uniq) == 2:
        return f"{uniq[0]} and {uniq[1]} {month_name[month]} {year}"
    head = ", ".join(str(d) for d in uniq[:-1])
    return f"{head} and {uniq[-1]} {month_name[month]} {year}"


def parse_event_day_numbers(text: str) -> list[int] | None:
    """Parse day number(s) like '14', '14,15', '14 and 15', '14-15', '14th & 15th'."""
    raw = (text or "").strip().lower()
    if not raw:
        return None
    raw = re.sub(r"\b(\d{1,2})(?:st|nd|rd|th)\b", r"\1", raw)
    raw = raw.replace("&", ",").replace("–", "-").replace("—", "-")
    raw = re.sub(r"\s+and\s+", ",", raw)
    raw = re.sub(r"\s+to\s+", "-", raw)
    raw = re.sub(r"\s*,\s*", ",", raw)
    raw = re.sub(r"\s*/\s*", "/", raw)
    raw = re.sub(r"\s*-\s*", "-", raw)
    raw = raw.strip(" .,!")

    if re.fullmatch(r"\d{1,2}", raw):
        day = int(raw)
        return [day] if 1 <= day <= 31 else None

    if re.fullmatch(r"\d{1,2}([,/\-]\d{1,2})+", raw):
        days = [int(part) for part in re.split(r"[,/\-]", raw)]
        if not all(1 <= d <= 31 for d in days):
            return None
        out: list[int] = []
        for day in days:
            if day not in out:
                out.append(day)
        return out if out else None

    return None


def iso_event_date(year: int, month: int, day: int) -> str:
    return f"{year:04d}-{month:02d}-{day:02d}"


def parse_year_id(button_id: str) -> int | None:
    if not (button_id or "").startswith("event_year_"):
        return None
    tail = button_id.split("event_year_", 1)[-1]
    if tail in {"more", "back"}:
        return None
    try:
        year = int(tail)
    except ValueError:
        return None
    current = today_ist().year
    if current <= year <= current + EVENT_YEAR_HORIZON:
        return year
    return None


def parse_month_id(button_id: str) -> int | None:
    bid = button_id or ""
    if bid.startswith("cal_month_") and bid != "cal_month_more":
        try:
            month = int(bid.split("_")[-1])
        except ValueError:
            return None
        if 1 <= month <= 12:
            return month
    # Legacy month_YYYY_MM
    if bid.startswith("month_") and bid != "month_other":
        parts = bid.split("_")
        if len(parts) == 3:
            try:
                month = int(parts[2])
            except ValueError:
                return None
            if 1 <= month <= 12:
                return month
    return None


def parse_day_id(button_id: str) -> int | None:
    if not (button_id or "").startswith("event_day_"):
        tail = button_id
    else:
        tail = button_id.split("event_day_", 1)[-1]
    if tail in {"more", "back"}:
        return None
    try:
        day = int(tail)
    except ValueError:
        return None
    if 1 <= day <= 31:
        return day
    return None


def valid_calendar_day(year: int, month: int, day: int) -> bool:
    try:
        date(year, month, day)
        return True
    except ValueError:
        return False


def event_date_is_past(year: int, month: int, day: int, *, ref: date | None = None) -> bool:
    """True when the calendar day is strictly before today (IST)."""
    if not valid_calendar_day(year, month, day):
        return False
    ref = ref or today_ist()
    return date(year, month, day) < ref


def event_dates_are_past(year: int, month: int, days: list[int], *, ref: date | None = None) -> bool:
    """True when the multi-day event has already ended (last day before today)."""
    if not days:
        return False
    last = max(int(d) for d in days)
    return event_date_is_past(year, month, last, ref=ref)
