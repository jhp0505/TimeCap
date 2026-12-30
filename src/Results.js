const React=window.React; const { useState }=React;
import { clock, dateText, rank, topThree, lengthText } from './model.js';
import { erase, getRoom, invite, collectReplies, save } from './links.js';
import { Copy, go, Heading, Icon, Modal, Share } from './ui.js';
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
export function ImportReply({
  hash,
  close,
  done,
  expectedId
}) {
  const [text, setText] = useState(hash ? '#' + hash : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState();
  React.useEffect(() => {
    let current = true;
    setError('');
    setDraft(undefined);
    if (!text.trim()) return;
    collectReplies(text, getRoom, expectedId).then(({
      result,
      added
    }) => {
      if (current) setDraft({
        title: result.meeting.title,
        names: added
      });
    }).catch(e => {
      if (current) setError(e.message);
    });
    return () => {
      current = false;
    };
  }, [text, expectedId]);
  async function accept() {
    if (!draft || loading) return;
    setLoading(true);
    try {
      const {
        result
      } = await collectReplies(text, getRoom, expectedId);
      save(result);
      done(result.meeting.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  return _jsxs(Modal, {
    title: "\uC751\uB2F5 \uAC00\uC838\uC624\uAE30",
    close: close,
    children: [!hash && _jsxs(_Fragment, {
      children: [_jsx("p", {
        children: "\uB2E8\uD1A1\uBC29\uC5D0\uC11C \uBCF5\uC0AC\uD55C \uC751\uB2F5 \uB9C1\uD06C\uB97C \uD55C\uAEBC\uBC88\uC5D0 \uB123\uC5B4\uB3C4 \uB3FC\uC694. \uAC19\uC740 \uC0AC\uB78C\uC774 \uBCF4\uB0B8 \uC5EC\uB7EC \uC751\uB2F5 \uC911 \uAC00\uC7A5 \uCD5C\uADFC \uAC83\uB9CC \uBC18\uC601\uD574\uC694."
      }), _jsx("textarea", {
        "aria-label": "\uC751\uB2F5 \uB9C1\uD06C",
        disabled: loading,
        value: text,
        placeholder: "\uCE5C\uAD6C\uAC00 \uBCF4\uB0B8 \uC751\uB2F5 \uB9C1\uD06C\uB97C \uBD99\uC5EC\uB123\uC73C\uC138\uC694.",
        onChange: e => setText(e.target.value)
      })]
    }), draft && _jsxs("p", {
      children: [_jsx("b", {
        children: draft.title
      }), " \uBAA8\uC784\uC5D0 ", _jsx("b", {
        children: draft.names.join(', ')
      }), " \uB2D8\uC758 \uC751\uB2F5\uC744 \uBC18\uC601\uD560\uAE4C\uC694?"]
    }), error && _jsx("p", {
      role: "alert",
      children: error
    }), draft && _jsx("button", {
      className: "primary full",
      disabled: loading,
      onClick: accept,
      children: "\uACB0\uACFC\uC5D0 \uBC18\uC601\uD558\uAE30"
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
  const [show, setShow] = useState('');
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
      }) : _jsxs("button", {
        className: "secondary",
        onClick: () => setShow('import'),
        children: [_jsx(Icon, {
          name: "ArrowDownToLine",
          size: 17
        }), "\uC751\uB2F5 \uAC00\uC838\uC624\uAE30"]
      })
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
            children: votes.length ? '다른 조건의 후보를 확인해 보세요.' : '초대 링크를 공유하고 응답을 가져오세요.'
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
              onClick: () => {
                var _latest$mine;
                if (!confirm(v.name + ' 님의 응답을 삭제할까요?')) return;
                const latest = getRoom(m.id);
                if (!latest) return go('list');
                save({
                  ...latest,
                  votes: latest.votes.filter(o => o.id !== v.id),
                  mine: ((_latest$mine = latest.mine) === null || _latest$mine === void 0 ? void 0 : _latest$mine.id) === v.id ? undefined : latest.mine
                });
                refresh();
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
            children: "\uBCC4\uBA85\uC740 \uCC38\uC5EC\uC790\uAC00 \uC9C1\uC811 \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC751\uB2F5\uACFC \uACB0\uACFC\uB294 \uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0 \uC800\uC7A5\uB3FC\uC694."
          })]
        })]
      })]
    }), show === 'import' && _jsx(ImportReply, {
      expectedId: m.id,
      close: () => setShow(''),
      done: id => {
        setShow('');
        refresh();
        go('room/' + id);
      }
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
    onClick: () => {
      if (confirm('이 브라우저에서 모임을 삭제할까요? ' + (room.key ? '이후에는 이미 보낸 초대의 응답을 열 수 없어요.' : '기존 응답을 수정할 수 없어요.'))) {
        erase(room.meeting.id);
        refresh();
      }
    },
    children: _jsx(Icon, {
      name: "Trash2",
      size: 17
    })
  });
}
