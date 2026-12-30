const React=window.React; const { useRef, useState }=React;
import { clock, dateText, empty, emptyWeek, fromWeek, lengthText, range, weekdays } from './model.js';
import { getRoom, randomId, save } from './links.js';
import { go, Heading, Icon, Modal } from './ui.js';
import { cloud, message, submit as sendVote } from './sync.js';
import { ImportWeek } from './ImportWeek.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
function Grid({
  labels,
  start,
  end,
  value,
  onChange,
  paint,
  week
}) {
  const [page, setPage] = useState(0);
  const [mobile, setMobile] = useState(() => window.innerWidth < 650);
  React.useEffect(() => {
    const resize = () => setMobile(window.innerWidth < 650);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const count = mobile ? 3 : 7;
  const first = Math.min(page, Math.floor((labels.length - 1) / count)) * count;
  const visible = labels.slice(first, first + count);
  const drag = useRef(null);
  const height = end - start;
  function apply(i) {
    const state = drag.current;
    if (!state || Math.floor(i / height) !== state.col) return;
    const updated = state.slots.slice();
    updated.fill(state.target, Math.min(state.start, i), Math.max(state.start, i) + 1);
    onChange(updated.join(''));
  }
  function begin(i) {
    drag.current = {
      start: i,
      slots: value.split(''),
      col: Math.floor(i / height),
      target: value[i] === paint ? '0' : paint
    };
    apply(i);
  }
  const labelsForState = week ? ['비어 있음', '고정 일정'] : ['어려움', '가능', '조정 가능'];
  return _jsxs(_Fragment, {
    children: [labels.length > count && _jsxs("div", {
      className: "row between pager",
      children: [_jsx("button", {
        className: "icon",
        disabled: !first,
        onClick: () => setPage(first / count - 1),
        "aria-label": "\uC55E \uB0A0\uC9DC",
        children: _jsx(Icon, {
          name: "ChevronLeft"
        })
      }), first + 1, "\u2013", first + visible.length, " / ", labels.length, _jsx("button", {
        className: "icon",
        disabled: first + count >= labels.length,
        onClick: () => setPage(first / count + 1),
        "aria-label": "\uB4A4 \uB0A0\uC9DC",
        children: _jsx(Icon, {
          name: "ChevronRight"
        })
      })]
    }), _jsx("div", {
      className: "grid-scroll",
      ref: el => {
        if (week && el && !el.dataset.ready) {
          var _el$querySelector;
          el.dataset.ready = '1';
          el.scrollTop = 32 * (((_el$querySelector = el.querySelector('.grid-time')) === null || _el$querySelector === void 0 ? void 0 : _el$querySelector.clientHeight) || 26);
        }
      },
      children: _jsxs("div", {
        className: 'slot-grid' + (week ? ' weekly' : ''),
        style: {
          gridTemplateColumns: '58px repeat(' + visible.length + ', minmax(0,1fr))'
        },
        children: [_jsx("div", {
          className: "grid-head",
          children: "\uC2DC\uAC04"
        }), visible.map(d => _jsx("div", {
          className: "grid-head",
          children: d
        }, d)), range(height).map(j => _jsxs(React.Fragment, {
          children: [_jsx("div", {
            className: 'grid-time' + ((start + j) % 4 === 0 ? ' hour' : ''),
            children: clock(start + j)
          }), visible.map((label, k) => {
            const i = (first + k) * height + j;
            return _jsx("button", {
              "data-index": i,
              "data-state": value[i],
              className: 'slot' + ((start + j) % 4 === 0 ? ' hour' : ''),
              "aria-label": label + ' ' + clock(start + j) + ' ' + labelsForState[Number(value[i])],
              onPointerDown: e => {
                if (e.button === 0) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  begin(i);
                }
              },
              onPointerMove: e => {
                if (!drag.current) return;
                const target = document.elementFromPoint(e.clientX, e.clientY);
                if (target !== null && target !== void 0 && target.dataset.index) apply(Number(target.dataset.index));
              },
              onLostPointerCapture: () => {
                drag.current = null;
              },
              onClick: e => {
                if (!e.detail) {
                  begin(i);
                  drag.current = null;
                }
              }
            }, i);
          })]
        }, j))]
      })
    }, first)]
  });
}
function savedWeek() {
  return localStorage.getItem('timecap.week') || emptyWeek();
}
export function Schedule() {
  const [week, setWeek] = useState(savedWeek);
  const [show, setShow] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [old, setOld] = useState('');
  function update(value) {
    setSaved(false);
    setWeek(value);
  }
  function replace(value) {
    setOld(week);
    update(value);
    setShow(false);
  }
  return _jsxs(_Fragment, {
    children: [_jsx(Heading, {
      title: "\uB0B4 \uC2DC\uAC04\uD45C",
      sub: "\uB9E4\uC8FC \uBC18\uBCF5\uB418\uB294 \uC218\uC5C5\uACFC \uC77C\uC815\uC744 \uD45C\uC2DC\uD574 \uB450\uBA74 \uC751\uB2F5\uD560 \uB54C \uC790\uB3D9\uC73C\uB85C \uC81C\uC678\uD574\uC694.",
      children: _jsxs("button", {
        className: "secondary",
        onClick: () => setShow(true),
        children: [_jsx(Icon, {
          name: "ImageUp"
        }), "SNUTT \uAC00\uC838\uC624\uAE30"]
      })
    }), _jsxs("section", {
      className: "panel editor",
      children: [_jsxs("div", {
        className: "row between wrap",
        children: [_jsxs("h2", {
          children: ["\uACE0\uC815 \uC77C\uC815 ", _jsx("span", {
            className: "count",
            children: lengthText(week.split('1').length - 1) || '0분'
          })]
        }), _jsxs("div", {
          className: "row",
          children: [old && _jsx("button", {
            className: "quiet",
            onClick: () => {
              update(old);
              setOld('');
            },
            children: "\uB418\uB3CC\uB9AC\uAE30"
          }), _jsxs("button", {
            className: "quiet",
            onClick: () => replace(emptyWeek()),
            children: [_jsx(Icon, {
              name: "RotateCcw",
              size: 15
            }), "\uCD08\uAE30\uD654"]
          })]
        })]
      }), _jsx("p", {
        children: "\uD0ED\uD558\uAC70\uB098 \uC704\uC544\uB798\uB85C \uB4DC\uB798\uADF8\uD558\uC138\uC694. \uC67C\uCABD \uC2DC\uAC04 \uB208\uAE08\uC744 \uBC00\uC5B4 \uC2A4\uD06C\uB864\uD560 \uC218 \uC788\uC5B4\uC694."
      }), _jsx(Grid, {
        labels: Array.from(weekdays),
        start: 0,
        end: 96,
        paint: "1",
        value: week,
        onChange: update,
        week: true
      }), _jsxs("div", {
        className: "bottom row between wrap",
        children: [_jsxs("span", {
          className: "muted row",
          children: [_jsx(Icon, {
            name: "LockKeyhole",
            size: 15
          }), "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uB9CC \uC800\uC7A5\uB3FC\uC694."]
        }), _jsxs("button", {
          className: "primary",
          onClick: () => {
            try {
              localStorage.setItem('timecap.week', week);
              setSaved(true);
              setError('');
            } catch {
              setError('저장 공간을 확인해 주세요.');
            }
          },
          children: [_jsx(Icon, {
            name: saved ? 'Check' : 'Save'
          }), saved ? '저장 완료' : '시간표 저장']
        })]
      }), error && _jsx("p", {
        role: "alert",
        children: error
      })]
    }), show && _jsx(ImportWeek, {
      close: () => setShow(false),
      apply: replace
    })]
  });
}
export function Participate({
  meeting: m
}) {
  var _mine$slots;
  const local = getRoom(m.id);
  const mine = local === null || local === void 0 ? void 0 : local.mine;
  const weekly = savedWeek();
  const [name, setName] = useState((mine === null || mine === void 0 ? void 0 : mine.name) || (!m.names.length ? localStorage.getItem('timecap.name') : '') || '');
  const [value, setValue] = useState((_mine$slots = mine === null || mine === void 0 ? void 0 : mine.slots) !== null && _mine$slots !== void 0 ? _mine$slots : weekly.includes('1') ? fromWeek(m, weekly) : empty(m));
  const [paint, setPaint] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [confirm, setConfirm] = useState(false);
  async function submit() {
    const clean = name.trim();
    if (!clean) return setError('참여할 이름을 선택하거나 입력해 주세요.');
    if (!/[12]/.test(value) && !confirm) return setConfirm(true);
    setBusy(true);
    setError('');
    try {
      var _getRoom, _room$mine, _room$mine$version, _room$mine2, _getRoom2;
      const room = (_getRoom = getRoom(m.id)) !== null && _getRoom !== void 0 ? _getRoom : {
        meeting: m,
        votes: []
      };
      if (JSON.stringify(room.meeting) !== JSON.stringify(m)) throw new Error('기존 모임과 다른 정보가 담긴 링크예요.');
      const vote = {
        name: clean,
        slots: value,
        id: ((_room$mine = room.mine) === null || _room$mine === void 0 ? void 0 : _room$mine.id) || randomId(),
        version: ((_room$mine$version = (_room$mine2 = room.mine) === null || _room$mine2 === void 0 ? void 0 : _room$mine2.version) !== null && _room$mine$version !== void 0 ? _room$mine$version : 0) + 1
      };
      await sendVote(m, vote, await cloud());
      const current = (_getRoom2 = getRoom(m.id)) !== null && _getRoom2 !== void 0 ? _getRoom2 : room;
      save({
        ...current,
        mine: vote
      });
      if (room.key) go('room/' + m.id);else setSent(true);
      localStorage.setItem('timecap.name', clean);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  if (sent) return _jsxs("section", {
    className: "panel empty",
    children: [_jsx(Icon, {
      name: "CheckCircle2",
      size: 42
    }), _jsx("h2", {
      children: "\uC751\uB2F5\uC744 \uC800\uC7A5\uD588\uC5B4\uC694"
    }), _jsxs("p", {
      children: [m.title, " \uBAA8\uC784\uC5D0 \uBC18\uC601\uB410\uC5B4\uC694. \uAC19\uC740 \uB9C1\uD06C\uC5D0\uC11C \uB2E4\uC2DC \uC218\uC815\uD560 \uC218 \uC788\uC5B4\uC694."]
    }), _jsxs("div", {
      className: "row",
      children: [_jsx("button", {
        className: "secondary",
        onClick: () => setSent(false),
        children: "\uB0B4 \uC751\uB2F5 \uC218\uC815"
      }), _jsx("button", {
        className: "primary",
        onClick: () => go('list'),
        children: "\uB0B4 \uBAA8\uC784\uC73C\uB85C"
      })]
    })]
  });
  return _jsxs(_Fragment, {
    children: [_jsx(Heading, {
      title: m.title,
      sub: lengthText(m.duration) + ' 모임  /  ' + m.dates.length + '일 중 선택  /  한국 시간'
    }), _jsxs("section", {
      className: "panel editor",
      children: [m.names.length ? _jsx("div", {
        className: "name-choices row wrap",
        children: m.names.map(n => _jsx("button", {
          "aria-pressed": name === n,
          disabled: !!mine && mine.name !== n,
          onClick: () => setName(n),
          children: n
        }, n))
      }) : _jsxs("label", {
        className: "name",
        children: ["\uCC38\uC5EC \uC774\uB984", _jsx("input", {
          readOnly: !!mine,
          placeholder: "\uC774\uB984 \uB610\uB294 \uB2C9\uB124\uC784",
          maxLength: 16,
          value: name,
          onChange: e => setName(e.target.value)
        })]
      }), _jsxs("div", {
        className: "row between wrap tools",
        children: [_jsx("div", {
          className: "row modes",
          children: ['가능', '조정 가능', '어려움'].map((label, i) => {
            const state = String((i + 1) % 3);
            return _jsxs("button", {
              "data-mode": state,
              "aria-pressed": paint === state,
              onClick: () => setPaint(state),
              children: [_jsx("i", {}), label]
            }, state);
          })
        }), _jsxs("div", {
          className: "row wrap",
          children: [weekly.includes('1') && _jsx("button", {
            className: "quiet",
            onClick: () => setValue(fromWeek(m, weekly)),
            children: "\uB0B4 \uC2DC\uAC04\uD45C \uC801\uC6A9"
          }), _jsx("button", {
            className: "quiet",
            onClick: () => setValue('1'.repeat(value.length)),
            children: "\uC804\uCCB4 \uAC00\uB2A5"
          }), _jsx("button", {
            className: "quiet",
            onClick: () => setValue(empty(m)),
            children: "\uCD08\uAE30\uD654"
          })]
        })]
      }), !!weekly.includes('1') && !mine && _jsxs("p", {
        className: "applied",
        children: [_jsx(Icon, {
          name: "CalendarCheck",
          size: 16
        }), "\uC800\uC7A5\uD55C \uACE0\uC815 \uC77C\uC815\uC744 \uBE80 \uBE48 \uC2DC\uAC04\uC744 \uBBF8\uB9AC \uC120\uD0DD\uD588\uC5B4\uC694."]
      }), _jsx("p", {
        children: "15\uBD84 \uB2E8\uC704\uB85C \uD0ED\uD558\uAC70\uB098 \uC704\uC544\uB798\uB85C \uB4DC\uB798\uADF8\uD558\uC138\uC694. \uC67C\uCABD \uC2DC\uAC04 \uB208\uAE08\uC5D0\uC11C \uC2A4\uD06C\uB864\uD560 \uC218 \uC788\uC5B4\uC694."
      }), _jsx(Grid, {
        labels: m.dates.map(dateText),
        start: m.start,
        end: m.end,
        value: value,
        onChange: setValue,
        paint: paint
      }), error && _jsx("p", {
        role: "alert",
        children: error
      }), _jsxs("div", {
        className: "bottom row between wrap",
        children: [_jsx("span", {
          className: "muted",
          children: "\uC81C\uCD9C\uD55C \uC2DC\uAC04\uB9CC \uC8FC\uCD5C\uC790\uC5D0\uAC8C \uC804\uB2EC\uB3FC\uC694."
        }), _jsxs("button", {
          className: "primary",
          disabled: busy,
          onClick: submit,
          children: [_jsx(Icon, {
            name: "Send",
            size: 17
          }), busy ? '저장 중…' : mine ? '응답 수정하기' : '응답 제출']
        })]
      })]
    }), confirm && _jsxs(Modal, {
      title: "\uAC00\uB2A5\uD55C \uC2DC\uAC04\uC774 \uC5C6\uB098\uC694?",
      close: () => setConfirm(false),
      children: [_jsx("p", {
        children: "\uBAA8\uB4E0 \uC2DC\uAC04\uC5D0 \uCC38\uC11D\uD558\uAE30 \uC5B4\uB835\uB2E4\uACE0 \uC751\uB2F5\uD569\uB2C8\uB2E4."
      }), _jsx("button", {
        className: "primary full",
        disabled: busy,
        onClick: submit,
        children: "\uBAA8\uB450 \uC5B4\uB824\uC6C0\uC73C\uB85C \uC751\uB2F5"
      })]
    })]
  });
}
