const React=window.React; const { useState }=React;
import { clock, dateText, rank, topThree, lengthText } from './model.js';
import { erase, getRoom, invite, save } from './links.js';
import { cloud, watch, seatId, message } from './sync.js';
import { Copy, go, Heading, Icon, Share } from './ui.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
function Option({
  item,
  total
}) {
  const when = dateText(item.day) + ' ' + clock(item.start) + '–' + clock(item.end);
  const all = item.available === total;
  return _jsxs("article", {
    className: "option",
    children: [_jsxs("div", {
      className: "row between wrap",
      children: [_jsx("h3", {
        children: when
      }), _jsx("span", {
        className: 'badge' + (all ? ' green' : ''),
        children: all ? '전원 가능' : item.available + ' / ' + total + '명 가능'
      })]
    }), _jsxs("div", {
      className: "attendance",
      "aria-hidden": "true",
      children: [_jsx("i", {
        style: {
          flex: item.available
        }
      }), _jsx("i", {
        style: {
          flex: item.changes.length
        }
      }), _jsx("i", {
        style: {
          flex: item.missed.length
        }
      })]
    }), all && _jsx("p", {
      children: "\uC751\uB2F5\uC790 \uBAA8\uB450\uAC00 \uCC98\uC74C\uBD80\uD130 \uB05D\uAE4C\uC9C0 \uCC38\uC11D\uD560 \uC218 \uC788\uC5B4\uC694."
    }), !!item.changes.length && _jsx("div", {
      className: "changes",
      children: item.changes.map(c => _jsxs("div", {
        className: "row between wrap",
        children: [_jsxs("span", {
          children: [_jsx("b", {
            children: c.name
          }), " ", c.intervals.join(', '), " ", _jsxs("strong", {
            children: [c.minutes, "\uBD84 \uC870\uC815 \uAC00\uB2A5"]
          })]
        }), _jsx(Copy, {
          className: "quiet",
          label: "\uC870\uC728 \uBB38\uAD6C \uBCF5\uC0AC",
          text: c.name + '님, ' + when + '에 모이려고 해요. ' + c.intervals.join(', ') + ' 시간 조정이 가능할까요?'
        })]
      }, c.name))
    }), !!item.missed.length && _jsxs("p", {
      children: ["\uCC38\uC11D \uC5B4\uB824\uC6C0 \xB7 ", item.missed.join(', ')]
    }), !item.missed.length && !all && _jsx("p", {
      children: "\uD45C\uC2DC\uD55C \uAD6C\uAC04\uC744 \uC870\uC815\uD558\uBA74 \uC751\uB2F5\uC790 \uBAA8\uB450 \uCC38\uC11D\uD560 \uC218 \uC788\uC5B4\uC694."
    })]
  });
}
export function Results({
  room,
  example = false,
  refresh
}) {
  const {
    meeting: m,
    votes
  } = room;
  const [status, setStatus] = useState('연결 중…');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);
  React.useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener('online', change);
    window.addEventListener('offline', change);
    return () => {
      window.removeEventListener('online', change);
      window.removeEventListener('offline', change);
    };
  }, []);
  React.useEffect(() => {
    if (example) return;
    let active = true;
    let stop = () => {};
    setError('');
    setStatus('연결 중…');
    cloud().then(service => {
      if (!active) return;
      stop = watch(room, service, (next, skipped) => {
        const current = getRoom(m.id);
        if (!(current !== null && current !== void 0 && current.key) || !active) return;
        const mine = current.mine && next.find(v => {
          var _current$mine;
          return v.id === ((_current$mine = current.mine) === null || _current$mine === void 0 ? void 0 : _current$mine.id);
        });
        save({
          ...current,
          mine,
          votes: next
        });
        setStatus(skipped ? skipped + '개 응답 확인 필요' : '실시간 반영 중');
        refresh();
      }, () => {
        if (active) setError('새 응답을 불러올 수 없어요. 모임을 만든 브라우저에서 다시 시도해 주세요.');
      });
    }).catch(e => {
      if (active) setError(message(e));
    });
    return () => {
      active = false;
      stop();
    };
  }, [m.id, example, retry]);
  const [filter, setFilter] = useState(-1);
  const [limit, setLimit] = useState(8);
  const ranked = rank(m, votes);
  const items = filter === -1 ? topThree(ranked) : ranked.filter(c => votes.length - c.available === filter);
  const missing = m.names.filter(n => !votes.some(v => v.name === n));
  return _jsxs(_Fragment, {
    children: [_jsx(Heading, {
      title: m.title,
      sub: (example ? '예시 모임  /  ' : '') + lengthText(m.duration) + '  /  ' + dateText(m.dates[0]) + (m.dates.length > 1 ? ' – ' + dateText(m.dates[m.dates.length - 1]) : '') + '  /  한국 시간',
      children: example ? _jsxs("button", {
        className: "secondary",
        onClick: () => go('new'),
        children: [_jsx(Icon, {
          name: "ArrowLeft"
        }), "\uBAA8\uC784 \uB9CC\uB4E4\uAE30"]
      }) : _jsx("span", {
        className: "count",
        role: "status",
        children: !online ? '오프라인' : error ? '연결 안 됨' : status
      })
    }), error && _jsxs("p", {
      role: "alert",
      children: [error, " ", _jsx("button", {
        className: "quiet",
        onClick: () => setRetry(i => i + 1),
        children: "\uB2E4\uC2DC \uC2DC\uB3C4"
      })]
    }), _jsxs("div", {
      className: "result-layout",
      children: [_jsxs("section", {
        className: "panel ranking",
        children: [_jsxs("div", {
          className: "row between",
          children: [_jsxs("h2", {
            children: [_jsx(Icon, {
              name: "Sparkles"
            }), "\uCD94\uCC9C \uC2DC\uAC04"]
          }), _jsxs("span", {
            className: "count",
            children: [votes.length, "\uBA85 \uC751\uB2F5"]
          })]
        }), _jsx("div", {
          className: "filters row",
          children: ['추천순', '전원 가능', '1명 제외', '2명 제외'].map((name, i) => _jsx("button", {
            "aria-pressed": filter === i - 1,
            onClick: () => {
              setFilter(i - 1);
              setLimit(8);
            },
            children: name
          }, name))
        }), _jsxs("p", {
          children: [filter === -1 ? '겹치지 않는 시간 중 최대 3개를 추천해요. ' : '응답자 기준이에요. ', "\uBCF4\uB77C\uC0C9\uC740 \uAC00\uB2A5, \uC8FC\uD669\uC0C9\uC740 \uC870\uC815 \uAC00\uB2A5, \uD68C\uC0C9\uC740 \uCC38\uC11D\uC774 \uC5B4\uB824\uC6B4 \uC778\uC6D0\uC774\uC5D0\uC694."]
        }), items.slice(0, limit).map(item => _jsx(Option, {
          item: item,
          total: votes.length
        }, item.day + item.start)), limit < items.length && _jsx("button", {
          className: "secondary full",
          onClick: () => setLimit(limit + 8),
          children: "\uC2DC\uAC04 \uB354 \uBCF4\uAE30"
        }), !items.length && _jsxs("div", {
          className: "empty",
          children: [_jsx(Icon, {
            name: "CalendarRange",
            size: 32
          }), _jsx("h3", {
            children: votes.length ? '이 조건에 맞는 시간이 없어요.' : '첫 응답을 기다리고 있어요.'
          }), _jsx("p", {
            children: votes.length ? '다른 조건의 후보를 확인해 보세요.' : '초대 링크를 공유하면 응답이 여기에 모여요.'
          })]
        })]
      }), _jsxs("aside", {
        children: [!example && _jsxs("section", {
          className: "panel",
          children: [_jsx("h2", {
            children: "\uCE5C\uAD6C \uCD08\uB300"
          }), _jsx(Share, {
            url: invite(m)
          }), _jsxs("button", {
            className: "secondary full",
            onClick: () => location.href = invite(m),
            children: [_jsx(Icon, {
              name: "SquarePen",
              size: 17
            }), room.mine ? '내 응답 수정' : '내 시간 입력']
          })]
        }), _jsxs("section", {
          className: "panel",
          children: [_jsxs("h2", {
            children: ["\uC751\uB2F5 \uD604\uD669 ", _jsxs("span", {
              className: "count",
              children: [votes.length, m.names.length ? '/' + m.names.length : '', "\uBA85"]
            })]
          }), votes.map(v => _jsxs("div", {
            className: "attendee row between",
            children: [_jsxs("span", {
              className: "row",
              children: [_jsx(Icon, {
                name: "CheckCircle2",
                size: 17
              }), v.name]
            }), !example && _jsx("button", {
              "aria-label": v.name + ' 응답 삭제',
              className: "icon",
              onClick: async () => {
                if (!confirm(v.name + ' 님의 응답을 삭제할까요?')) return;
                try {
                  await (await cloud()).remove(m.id, await seatId(m.id, v.name));
                } catch (e) {
                  setError(message(e));
                }
              },
              children: _jsx(Icon, {
                name: "X",
                size: 16
              })
            })]
          }, v.id)), !!missing.length && _jsxs("p", {
            children: ["\uBBF8\uC751\uB2F5 \xB7 ", missing.join(', ')]
          }), !votes.length && !missing.length && _jsx("p", {
            children: "\uCC38\uC5EC\uD55C \uC774\uB984\uC774 \uC5EC\uAE30\uC5D0 \uD45C\uC2DC\uB3FC\uC694."
          }), !example && _jsx("p", {
            children: "\uBCC4\uBA85\uC740 \uCC38\uC5EC\uC790\uAC00 \uC9C1\uC811 \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC751\uB2F5\uC744 \uC0AD\uC81C\uD558\uBA74 \uD574\uB2F9 \uC774\uB984\uC73C\uB85C \uB2E4\uC2DC \uCC38\uC5EC\uD560 \uC218 \uC788\uC5B4\uC694."
          })]
        })]
      })]
    })]
  });
}
export function Remove({
  room,
  refresh
}) {
  return _jsx("button", {
    className: "icon",
    "aria-label": room.meeting.title + ' 삭제',
    onClick: async () => {
      if (!confirm(room.key ? '모임과 모든 응답을 삭제할까요? 초대 링크도 더 이상 쓸 수 없어요.' : '내 응답을 삭제하고 모임에서 나갈까요?')) return;
      try {
        const service = await cloud();
        const id = room.meeting.id;
        if (room.key) await service.close(id);else if (room.mine) await service.remove(id, await seatId(id, room.mine.name));
        erase(id);
        refresh();
      } catch (e) {
        window.alert(message(e));
      }
    },
    children: _jsx(Icon, {
      name: "Trash2",
      size: 17
    })
  });
}
