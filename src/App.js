const React=window.React; const { useState, useEffect }=React;
const {createRoot}=window.ReactDOM;
import { Heading, Icon, go, Modal, Share } from './ui.js';
import { dateText, example, lengthText } from './model.js';
import { getRoom, rooms, readInvite, urlFor, invite } from './links.js';
import { Results, Remove, ImportReply } from './Results.js';
import { Schedule, Participate } from './Slots.js';
import Create from './Create.js';
const _jsx=(tag,props,key)=>React.createElement(tag,key===undefined?props:{...props,key}), _jsxs=_jsx, _Fragment=React.Fragment;
function History({
  refresh
}) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState('전체');
  const [show, setShow] = useState('');
  const list = rooms().filter(r => filter === '전체' || (filter === '만든 모임' ? r.key : !r.key));
  const index = Math.max(0, Math.min(page, Math.ceil(list.length / 8) - 1));
  const room = getRoom(show);
  return _jsxs(_Fragment, {
    children: [_jsx(Heading, {
      title: "\uB0B4 \uBAA8\uC784",
      sub: "\uC774 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uB9CC\uB4E4\uAC70\uB098 \uC751\uB2F5\uD55C \uBAA8\uC784\uC774\uC5D0\uC694.",
      children: _jsxs("button", {
        onClick: () => setShow('import'),
        className: "secondary",
        children: [_jsx(Icon, {
          name: "ArrowDownToLine",
          size: 17
        }), "\uC751\uB2F5 \uAC00\uC838\uC624\uAE30"]
      })
    }), _jsxs("section", {
      className: "panel history",
      children: [_jsx("div", {
        className: "row filters",
        children: ['전체', '만든 모임', '참여한 모임'].map(label => _jsx("button", {
          "aria-pressed": filter === label,
          onClick: () => {
            setPage(0);
            setFilter(label);
          },
          children: label
        }, label))
      }), list.slice(index * 8, index * 8 + 8).map(r => _jsxs("div", {
        className: "entry row",
        children: [_jsxs("button", {
          className: "entry-title",
          onClick: () => {
            location.href = r.key ? urlFor('room/' + r.meeting.id) : invite(r.meeting);
          },
          children: [_jsx("b", {
            children: r.meeting.title
          }), _jsxs("span", {
            children: [dateText(r.meeting.dates[0]), "\uBD80\uD130 ", r.meeting.dates.length, "\uC77C \uD6C4\uBCF4 / ", lengthText(r.meeting.duration)]
          })]
        }), r.key ? _jsxs("button", {
          className: "quiet",
          onClick: () => go('room/' + r.meeting.id),
          children: [r.votes.length, "\uBA85 \uC751\uB2F5", _jsx(Icon, {
            name: "ChevronRight"
          })]
        }) : _jsx("button", {
          className: "quiet",
          onClick: () => setShow(r.meeting.id),
          children: "\uC751\uB2F5 \uB9C1\uD06C"
        }), _jsx(Remove, {
          room: r,
          refresh: refresh
        })]
      }, r.meeting.id)), !list.length && _jsxs("div", {
        className: "empty",
        children: [_jsx(Icon, {
          name: "CalendarPlus",
          size: 34
        }), _jsx("h3", {
          children: "\uC544\uC9C1 \uBAA8\uC784\uC774 \uC5C6\uC5B4\uC694."
        }), _jsx("button", {
          className: "primary",
          onClick: () => go('new'),
          children: "\uBAA8\uC784 \uB9CC\uB4E4\uAE30"
        })]
      }), list.length > 8 && _jsxs("div", {
        className: "row pager",
        children: [_jsx("button", {
          className: "icon",
          "aria-label": "\uC774\uC804 \uD398\uC774\uC9C0",
          disabled: !index,
          onClick: () => setPage(index - 1),
          children: _jsx(Icon, {
            name: "ChevronLeft"
          })
        }), index + 1, " / ", Math.ceil(list.length / 8), _jsx("button", {
          className: "icon",
          "aria-label": "\uB2E4\uC74C \uD398\uC774\uC9C0",
          disabled: (index + 1) * 8 >= list.length,
          onClick: () => setPage(index + 1),
          children: _jsx(Icon, {
            name: "ChevronRight"
          })
        })]
      })]
    }), (room === null || room === void 0 ? void 0 : room.reply) && _jsx(Modal, {
      title: "\uB0B4 \uC751\uB2F5 \uB9C1\uD06C",
      close: () => setShow(''),
      children: _jsx(Share, {
        url: urlFor(room.reply),
        reply: true
      })
    }), show === 'import' && _jsx(ImportReply, {
      close: () => setShow(''),
      done: id => go('room/' + id)
    })]
  });
}
function Screen({
  hash,
  refresh
}) {
  const [page, code] = hash.split('/');
  switch (page) {
    case 'new':
      return _jsx(Create, {});
    case 'list':
      return _jsx(History, {
        refresh: refresh
      });
    case 'week':
      return _jsx(Schedule, {});
    case 'example':
      return _jsx(Results, {
        example: true,
        room: example(),
        refresh: refresh
      });
    case 'join':
      try {
        return _jsx(Participate, {
          meeting: readInvite(code)
        });
      } catch {
        break;
      }
    case 'reply':
      return _jsxs(_Fragment, {
        children: [_jsx(History, {
          refresh: refresh
        }), _jsx(ImportReply, {
          hash: hash,
          close: () => go('list'),
          done: id => go('room/' + id)
        })]
      });
    case 'room':
      {
        const room = getRoom(code);
        if (room !== null && room !== void 0 && room.key) return _jsx(Results, {
          room: room,
          refresh: refresh
        });
      }
  }
  return _jsxs("section", {
    className: "panel empty",
    children: [_jsx("h2", {
      children: "\uBAA8\uC784\uC744 \uC5F4 \uC218 \uC5C6\uC5B4\uC694"
    }), _jsx("p", {
      children: "\uCD08\uB300 \uC8FC\uC18C\uAC00 \uC644\uC804\uD55C\uC9C0 \uD655\uC778\uD558\uC138\uC694. \uC8FC\uCD5C\uC790 \uD654\uBA74\uC740 \uBAA8\uC784\uC744 \uB9CC\uB4E0 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uC5F4 \uC218 \uC788\uC5B4\uC694."
    }), _jsx("button", {
      className: "secondary",
      onClick: () => go('list'),
      children: "\uB0B4 \uBAA8\uC784\uC73C\uB85C"
    })]
  });
}
const readHash = () => location.hash.slice(1) || 'new';
function App() {
  const [hash, setHash] = useState(readHash);
  const [guide, setGuide] = useState(false);
  const [, update] = useState(0);
  const refresh = () => update(i => i + 1);
  useEffect(() => {
    function navigate() {
      setGuide(false);
      setHash(readHash());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', navigate);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const nav = hash === 'new' || hash === 'example' ? 'new' : hash === 'week' ? 'week' : 'list';
  return _jsxs(_Fragment, {
    children: [_jsx("header", {
      children: _jsxs("div", {
        className: "nav-inner",
        children: [_jsxs("a", {
          href: "#new",
          className: "brand",
          children: [_jsx("img", {
            src: "./cap.svg",
            width: "35",
            height: "35",
            alt: "\u2229"
          }), "TimeCap"]
        }), _jsx("nav", {
          children: [['new', '모임 만들기'], ['list', '내 모임'], ['week', '내 시간표']].map(([id, label]) => _jsx("a", {
            "aria-current": id === nav ? 'page' : undefined,
            href: '#' + id,
            children: label
          }, id))
        }), _jsxs("button", {
          className: "guide",
          onClick: () => setGuide(true),
          children: [_jsx(Icon, {
            name: "CircleHelp",
            size: 18
          }), "\uC0AC\uC6A9 \uBC29\uBC95"]
        })]
      })
    }), _jsx("main", {
      children: _jsx(Screen, {
        hash: hash,
        refresh: refresh
      }, hash)
    }), guide && _jsxs(Modal, {
      title: "TimeCap \uC0AC\uC6A9 \uBC29\uBC95",
      close: () => setGuide(false),
      children: [_jsxs("div", {
        children: [_jsx("h3", {
          children: "\uBAA8\uC784\uC744 \uB9CC\uB4E4 \uB54C"
        }), _jsx("p", {
          children: "\uB0A0\uC9DC\uC640 \uC18C\uC694 \uC2DC\uAC04\uC744 \uC815\uD558\uACE0, \uCD08\uB300 \uB9C1\uD06C\uB97C \uCE74\uD1A1\uC5D0 \uBD99\uC5EC\uB123\uC73C\uC138\uC694. \uB9C1\uD06C\uC5D0 \uBAA8\uC784 \uC774\uB984\uACFC \uB4F1\uB85D\uD55C \uBCC4\uBA85\uC774 \uD3EC\uD568\uB429\uB2C8\uB2E4."
        })]
      }), _jsxs("div", {
        children: [_jsx("h3", {
          children: "\uCD08\uB300\uB97C \uBC1B\uC558\uC744 \uB54C"
        }), _jsx("p", {
          children: "\uC774\uB984\uACFC \uC2DC\uAC04\uC744 \uC120\uD0DD\uD574 \uC751\uB2F5 \uB9C1\uD06C\uB97C \uB9CC\uB4E4\uACE0 \uC8FC\uCD5C\uC790\uC5D0\uAC8C \uBCF4\uB0B4\uC138\uC694. \uC9C1\uC811 \uC870\uC815\uD560 \uC218 \uC788\uB294 \uC2DC\uAC04\uB9CC \uC8FC\uD669\uC0C9\uC73C\uB85C \uD45C\uC2DC\uD558\uC138\uC694."
        })]
      }), _jsxs("div", {
        children: [_jsx("h3", {
          children: "\uC751\uB2F5\uC744 \uBAA8\uC744 \uB54C"
        }), _jsx("p", {
          children: "\uBAA8\uC784\uC744 \uB9CC\uB4E0 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uC751\uB2F5 \uB9C1\uD06C\uB97C \uC5F4\uAC70\uB098 \u2018\uB0B4 \uBAA8\uC784\u2019\uC5D0\uC11C \u2018\uC751\uB2F5 \uAC00\uC838\uC624\uAE30\u2019\uB97C \uB204\uB974\uC138\uC694. \uC5EC\uB7EC \uBA85\uC758 \uACB0\uACFC\uB97C \uBE44\uAD50\uD558\uACE0 \uC870\uC728\uD560 \uBB38\uAD6C\uB97C \uBCF5\uC0AC\uD560 \uC218 \uC788\uC5B4\uC694."
        })]
      }), _jsxs("div", {
        children: [_jsx("h3", {
          children: "\uB0B4 \uC2DC\uAC04\uD45C\uB97C \uB2E4\uC2DC \uC4F8 \uB54C"
        }), _jsx("p", {
          children: "SNUTT \uCEA1\uCC98\uB098 \uC2DC\uAC04\uD45C JSON\uC744 \uBD88\uB7EC\uC640 \uACE0\uC815 \uC77C\uC815\uC744 \uC800\uC7A5\uD558\uC138\uC694. \uAC19\uC740 \uBE0C\uB77C\uC6B0\uC800\uC5D0\uC11C \uB2E4\uC74C \uCD08\uB300\uB97C \uC5F4\uBA74 \uBE48 \uC2DC\uAC04\uC774 \uBA3C\uC800 \uC120\uD0DD\uB3FC\uC694."
        })]
      }), _jsx("p", {
        children: "\uBE0C\uB77C\uC6B0\uC800 \uB370\uC774\uD130\uB97C \uC9C0\uC6B0\uBA74 \uAE30\uC874 \uBAA8\uC784\uACFC \uC751\uB2F5\uC744 \uC5EC\uB294 \uB370 \uD544\uC694\uD55C \uD0A4\uB3C4 \uC0AD\uC81C\uB3FC\uC694."
      }), _jsx("button", {
        className: "primary full",
        onClick: () => setGuide(false),
        children: "\uD655\uC778"
      })]
    })]
  });
}
createRoot(document.getElementById('root')).render(_jsx(App, {}));
