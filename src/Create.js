const React=window.React; const { useState }=React;
import { asDate, range, iso, today, addDays, dayIndex, dateText, maxDates, lengthText, maxPeople } from './model.js';
import { cloud, publish, message } from './sync.js';
import { newRoom, save, erase } from './links.js';
import { Icon, Heading, go, TimeSelect } from './ui.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
function Calendar({
  dates,
  setDates
}) {
  const now = today();
  const [month, setMonth] = useState(dates[0].slice(0, 7));
  const [warning, setWarning] = useState('');
  const first = asDate(month + '-01');
  const year = first.getUTCFullYear();
  const m = first.getUTCMonth();
  const next = delta => iso(new Date(Date.UTC(year, m + delta, 1))).slice(0, 7);
  const start = addDays(month + '-01', -first.getUTCDay());
  const weeks = Math.ceil((first.getUTCDay() + new Date(Date.UTC(year, m + 1, 0)).getUTCDate()) / 7);
  const monday = addDays(now, 7 - dayIndex(now));
  function select(d) {
    setWarning('');
    if (dates.includes(d)) setDates(dates.filter(x => x !== d));else if (dates.length < maxDates) setDates([...dates, d].sort());else setWarning('한 번에 최대 14일까지 선택할 수 있어요.');
  }
  function preset(start, count) {
    setWarning('');
    setDates(range(count).map(i => addDays(start, i)));
    setMonth(start.slice(0, 7));
  }
  return _jsxs("section", {
    className: "panel calendar",
    children: [_jsxs("div", {
      className: "row between",
      children: [_jsxs("h2", {
        children: ["\uD6C4\uBCF4 \uB0A0\uC9DC ", _jsxs("span", {
          className: "count",
          children: [dates.length, "\uC77C \uC120\uD0DD"]
        })]
      }), _jsxs("button", {
        className: "quiet",
        onClick: () => {
          setWarning('');
          setDates([]);
        },
        children: [_jsx(Icon, {
          name: "RotateCcw",
          size: 15
        }), "\uCD08\uAE30\uD654"]
      })]
    }), _jsxs("div", {
      className: "month row between",
      children: [_jsxs("strong", {
        children: [year, "\uB144 ", m + 1, "\uC6D4"]
      }), _jsxs("div", {
        className: "row",
        children: [_jsx("button", {
          className: "icon",
          "aria-label": "\uC774\uC804 \uB2EC",
          disabled: month <= now.slice(0, 7),
          onClick: () => setMonth(next(-1)),
          children: _jsx(Icon, {
            name: "ChevronLeft"
          })
        }), _jsx("button", {
          className: "today",
          onClick: () => setMonth(now.slice(0, 7)),
          children: "\uC624\uB298"
        }), _jsx("button", {
          className: "icon",
          "aria-label": "\uB2E4\uC74C \uB2EC",
          onClick: () => setMonth(next(1)),
          children: _jsx(Icon, {
            name: "ChevronRight"
          })
        })]
      })]
    }), _jsxs("div", {
      className: "days",
      children: [Array.from('일월화수목금토').map(day => _jsx("span", {
        children: day
      }, day)), range(weeks * 7).map(i => {
        const d = addDays(start, i),
          active = dates.includes(d);
        return _jsx("button", {
          "aria-label": d,
          "aria-pressed": active,
          disabled: d < now,
          className: [d === now ? 'current' : '', !d.startsWith(month) ? 'faint' : '', active && i % 7 && dates.includes(addDays(d, -1)) ? 'prev' : '', active && i % 7 !== 6 && dates.includes(addDays(d, 1)) ? 'next' : ''].join(' '),
          onClick: () => select(d),
          children: _jsx("span", {
            children: asDate(d).getUTCDate()
          })
        }, d);
      })]
    }), _jsxs("div", {
      className: "presets row",
      children: [_jsx("button", {
        onClick: () => preset(now, 7),
        children: "\uC624\uB298\uBD80\uD130 7\uC77C"
      }), _jsx("button", {
        onClick: () => preset(monday, 5),
        children: "\uB2E4\uC74C \uC8FC \uD3C9\uC77C"
      }), _jsx("button", {
        onClick: () => preset(addDays(now, (5 - dayIndex(now) + 7) % 7), 2),
        children: "\uB2E4\uAC00\uC624\uB294 \uC8FC\uB9D0"
      })]
    }), _jsxs("div", {
      className: "selection row",
      "aria-live": "polite",
      children: [_jsx(Icon, {
        name: "CalendarCheck",
        size: 17
      }), warning || (dates.length ? dates.length < 4 ? dates.map(dateText).join(', ') : dateText(dates[0]) + ' 외 ' + (dates.length - 1) + '일' : '달력에서 날짜를 선택해 주세요.')]
    })]
  });
}
export default function Create() {
  const [dates, setDates] = useState(() => range(3).map(n => addDays(today(), n + 1)));
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(4);
  const [start, setStart] = useState(36);
  const [end, setEnd] = useState(84);
  const [list, setList] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const names = list.split(/[,，\n]/).map(n => n.trim()).filter(Boolean);
  async function create() {
    if (!dates.length) return setError('후보 날짜를 하나 이상 선택해 주세요.');
    if (end - start < duration) return setError('모임 길이 이상으로 시간대를 설정해 주세요.');
    if (names.length > maxPeople || names.some(n => n.length > 16)) return setError('이름은 16자 이내로 30명까지 등록할 수 있어요.');
    if (new Set(names).size !== names.length) return setError('같은 이름은 구별할 수 있게 적어 주세요.');
    setBusy(true);
    try {
      const room = await newRoom({
        title: title.trim() || '새 모임',
        dates,
        duration,
        start,
        end,
        names
      });
      const service = await cloud();
      save(room);
      try {
        await publish(room.meeting, service);
      } catch (e) {
        erase(room.meeting.id);
        throw e;
      }
      go('room/' + room.meeting.id);
    } catch (e) {
      setBusy(false);
      setError(message(e));
    }
  }
  return _jsxs(_Fragment, {
    children: [_jsx(Heading, {
      title: "\uBAA8\uC784 \uB9CC\uB4E4\uAE30",
      sub: "\uD568\uAED8\uD560 \uB0A0\uC9DC\uC640 \uC2DC\uAC04\uB300\uB97C \uC815\uD558\uACE0, \uCD08\uB300 \uB9C1\uD06C\uB97C \uACF5\uC720\uD558\uC138\uC694.",
      children: _jsxs("button", {
        className: "sample",
        onClick: () => go('example'),
        children: [_jsx(Icon, {
          name: "Sparkles",
          size: 17
        }), "\uCD94\uCC9C \uACB0\uACFC \uBBF8\uB9AC\uBCF4\uAE30", _jsx(Icon, {
          name: "ChevronRight",
          size: 15
        })]
      })
    }), _jsxs("div", {
      className: "create-layout",
      children: [_jsx(Calendar, {
        dates: dates,
        setDates: setDates
      }), _jsxs("section", {
        className: "panel options",
        children: [_jsx("h2", {
          children: "\uBAA8\uC784 \uC815\uBCF4"
        }), _jsxs("label", {
          children: ["\uBAA8\uC784 \uC774\uB984", _jsx("input", {
            value: title,
            maxLength: 50,
            placeholder: "\uC608\uC2DC) \uC640\uD50C \uC2A4\uD130\uB514",
            onChange: e => setTitle(e.target.value)
          })]
        }), _jsxs("div", {
          children: [_jsx("div", {
            className: "field-title",
            children: "\uBAA8\uC784 \uC2DC\uAC04"
          }), _jsx("div", {
            className: "segments",
            children: [2, 4, 6, 8].map(n => _jsx("button", {
              "aria-pressed": duration === n,
              onClick: () => setDuration(n),
              children: lengthText(n)
            }, n))
          })]
        }), _jsxs("div", {
          children: [_jsxs("div", {
            className: "field-title",
            children: ["\uD6C4\uBCF4 \uC2DC\uAC04\uB300 ", _jsx("small", {
              children: "\uD55C\uAD6D \uC2DC\uAC04"
            })]
          }), _jsxs("div", {
            className: "row times",
            children: [_jsx(TimeSelect, {
              label: "\uC2DC\uC791 \uC2DC\uAC04",
              value: start,
              end: 94,
              onChange: setStart
            }), _jsx("span", {
              children: "\u2013"
            }), _jsx(TimeSelect, {
              label: "\uC885\uB8CC \uC2DC\uAC04",
              value: end,
              start: 2,
              onChange: setEnd
            })]
          })]
        }), _jsxs("div", {
          className: "guests",
          children: [_jsxs("button", {
            className: "between full",
            onClick: () => setShow(!show),
            "aria-expanded": show,
            children: [_jsxs("span", {
              className: "row",
              children: [_jsx(Icon, {
                name: "UsersRound",
                size: 18
              }), "\uCC38\uC11D\uC790 \uBBF8\uB9AC \uB4F1\uB85D ", _jsx("small", {
                children: names.length ? names.length + '명' : '선택'
              })]
            }), _jsx(Icon, {
              name: show ? 'ChevronUp' : 'ChevronDown',
              size: 17
            })]
          }), show && _jsxs(_Fragment, {
            children: [_jsx("textarea", {
              "aria-label": "\uCC38\uC11D\uC790 \uBCC4\uBA85",
              value: list,
              onChange: e => setList(e.target.value),
              placeholder: "\uC900\uD638, \uC6B0\uC2DD, \uC900\uC2DD"
            }), _jsx("p", {
              children: "\uC27C\uD45C\uB098 \uC904\uBC14\uAFC8\uC73C\uB85C \uB098\uB220 \uC8FC\uC138\uC694. \uB9C1\uD06C\uB97C \uBC1B\uC740 \uBAA8\uB450\uAC00 \uC774 \uC774\uB984\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694. \uBE44\uC6CC \uB450\uBA74 \uAC01\uC790 \uC785\uB825\uD574\uC694."
            })]
          })]
        }), error && _jsx("p", {
          role: "alert",
          children: error
        }), _jsxs("button", {
          className: "primary large full",
          disabled: busy,
          onClick: create,
          children: [_jsx(Icon, {
            name: "Link2",
            size: 21
          }), "\uCD08\uB300 \uB9C1\uD06C \uB9CC\uB4E4\uAE30"]
        })]
      })]
    })]
  });
}
