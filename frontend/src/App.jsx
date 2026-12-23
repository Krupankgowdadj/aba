import { useState, useEffect, useRef } from "react";
import "./App.css";

const API = "http://localhost:5000/api";

function App() {
  const [students, setStudents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [page, setPage] = useState("Dashboard");
  const [current, setCurrent] = useState("");
  const [search, setSearch] = useState("");

  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [year, setYear] = useState("");
  const [teach, setTeach] = useState("");
  const [learn, setLearn] = useState("");

  const [chatId, setChatId] = useState("");
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [sending, setSending] = useState(false);

  const chatEnd = useRef(null);

  // Load Students and Requests
  const loadData = async () => {
    try {
      const [s, r] = await Promise.all([
        fetch(`${API}/students`),
        fetch(`${API}/requests`)
      ]);

      if (!s.ok || !r.ok) throw new Error();

      setStudents(await s.json());
      setRequests(await r.json());

    } catch (error) {
      console.log("Backend connection failed");
    }
  };

  useEffect(() => {
    loadData();

    const timer = setInterval(loadData, 3000);

    return () => clearInterval(timer);
  }, []);

  // Register Student
  const addStudent = async (e) => {
    e.preventDefault();

    const student = {
      name: name.trim(),
      department: department.trim(),
      year,
      teachSkills: teach.split(",")
        .map(s => s.trim()).filter(Boolean),
      learnSkills: learn.split(",")
        .map(s => s.trim()).filter(Boolean)
    };

    try {
      const res = await fetch(`${API}/students`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(student)
      });

      if (!res.ok) throw new Error();

      const data = await res.json();

      setCurrent(data._id);
      setName("");
      setDepartment("");
      setYear("");
      setTeach("");
      setLearn("");
      setChatId("");

      await loadData();
      setPage("Dashboard");

      alert("Student registered successfully!");

    } catch (error) {
      alert("Registration failed");
    }
  };

  const myProfile = students.find(
    s => s._id === current
  );

  // Find Matching Students
  const matches = myProfile
    ? students.filter(s =>
        s._id !== current &&
        s.teachSkills?.some(skill =>
          myProfile.learnSkills?.some(
            wanted =>
              wanted.toLowerCase() === skill.toLowerCase()
          )
        )
      )
    : [];

  // Send Request
  const sendRequest = async (receiver) => {
    if (!current) {
      alert("Select your student profile first");
      return;
    }

    try {
      const res = await fetch(`${API}/requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sender: current,
          receiver
        })
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        return;
      }

      alert("Exchange request sent!");
      await loadData();

    } catch (error) {
      alert("Backend connection failed");
    }
  };

  // Accept or Reject Request
  const updateRequest = async (id, status) => {
    try {
      const res = await fetch(`${API}/requests/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });

      if (!res.ok) throw new Error();

      await loadData();

    } catch (error) {
      alert("Unable to update request");
    }
  };

  const myRequests = requests.filter(r =>
    r.sender?._id === current ||
    r.receiver?._id === current
  );

  const accepted = myRequests.filter(
    r => r.status === "Accepted"
  );

  const pending = myRequests.filter(
    r => r.status === "Pending"
  );

  const activeChat = accepted.find(
    r => r._id === chatId
  );

  // Get Other Student Name
  const otherName = (r) =>
    r.sender?._id === current
      ? r.receiver?.name
      : r.sender?.name;

  // Load Chat Messages
  useEffect(() => {
    if (!chatId || !current) return;

    let active = true;

    const loadMessages = async () => {
      try {
        const res = await fetch(
          `${API}/chat/${chatId}?studentId=${current}`
        );

        if (!res.ok) throw new Error();

        const data = await res.json();

        if (active) {
          setMessages(old =>
            JSON.stringify(old) === JSON.stringify(data)
              ? old : data
          );
        }

      } catch (error) {
        console.log("Chat connection failed");
      }
    };

    loadMessages();

    const timer = setInterval(loadMessages, 1500);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [chatId, current]);

  // Scroll to Latest Message
  useEffect(() => {
    chatEnd.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages]);

  // Open Chat
  const openChat = (id) => {
    setMessages([]);
    setMessage("");
    setSessionTime("");
    setChatId(id);
    setPage("Chat");
  };

  // Send Message
  const sendMessage = async (e) => {
    e.preventDefault();

    if (!message.trim() || sending) return;

    setSending(true);

    try {
      const res = await fetch(`${API}/chat/${chatId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sender: current,
          text: message.trim()
        })
      });

      if (!res.ok) throw new Error();

      setMessage("");

    } catch (error) {
      alert("Unable to send message");
    } finally {
      setSending(false);
    }
  };

  // Schedule Study Session
  const scheduleSession = async (e) => {
    e.preventDefault();

    try {
      const res = await fetch(
        `${API}/session/${chatId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            studentId: current,
            sessionTime
          })
        }
      );

      const data = await res.json();

      if (!res.ok) {
        alert(data.error);
        return;
      }

      setSessionTime("");
      await loadData();
      alert("Study session scheduled!");

    } catch (error) {
      alert("Unable to schedule session");
    }
  };

  // Complete Session
  const completeSession = async () => {
    try {
      const res = await fetch(
        `${API}/session/${chatId}/complete`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            studentId: current
          })
        }
      );

      if (!res.ok) throw new Error();

      await loadData();

    } catch (error) {
      alert("Unable to complete session");
    }
  };

  // Student Card
  const studentCard = (s, showRequest = false) => (
    <div className="student" key={s._id}>
      <div className="avatar">
        {s.name?.charAt(0).toUpperCase()}
      </div>

      <div className="student-info">
        <h3>{s.name}</h3>
        <p>{s.department} • {s.year}</p>

        <div className="skills">
          <span className="teach">
            Teach: {s.teachSkills?.join(", ")}
          </span>

          <span className="learn">
            Learn: {s.learnSkills?.join(", ")}
          </span>
        </div>
      </div>

      {showRequest && (
        <button onClick={() => sendRequest(s._id)}>
          Send Request
        </button>
      )}
    </div>
  );

  const menu = [
    "Dashboard",
    "Find Matches",
    "Student Profiles",
    "My Requests",
    "My Chats",
    "My Profile",
    "Register"
  ];

  return (
    <div className="layout">

      {/* Sidebar */}
      <aside className="sidebar">
        <h1>SkillSwap</h1>
        <p>Learn • Teach • Grow</p>

        {menu.map(item => (
          <div
            key={item}
            className={
              page === item ? "menu active" : "menu"
            }
            onClick={() => setPage(item)}
          >
            {item}
          </div>
        ))}

        <div className="sidebar-bottom">
          Exchange Skills,<br />
          Build Your Future!
        </div>
      </aside>

      <main className="content">

        {/* Profile Selector */}
        <div className="topbar">
          <h2>{page}</h2>

          <select
            value={current}
            onChange={e => {
              setCurrent(e.target.value);
              setChatId("");
              setMessages([]);

              if (page === "Chat") {
                setPage("My Chats");
              }
            }}
          >
            <option value="">Select your profile</option>

            {students.map(s => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Dashboard */}
        {page === "Dashboard" && (
          <>
            <header className="banner">
              <h1>SkillSwap</h1>
              <h3>A Skill Exchange Platform for Students</h3>
              <p>Teach what you know. Learn what you want.</p>
            </header>

            <div className="stats-grid">
              <div className="stat">
                <h2>{students.length}</h2>
                <p>Total Students</p>
              </div>

              <div className="stat">
                <h2>{matches.length}</h2>
                <p>Your Matches</p>
              </div>

              <div className="stat">
                <h2>{pending.length}</h2>
                <p>Pending Requests</p>
              </div>

              <div className="stat">
                <h2>{accepted.length}</h2>
                <p>Accepted Exchanges</p>
              </div>
            </div>

            <section className="panel">
              <h2>Your Matches</h2>

              {!current && (
                <p>Select your profile above.</p>
              )}

              {current && matches.length === 0 && (
                <p>No matching students found.</p>
              )}

              {matches.map(s => studentCard(s, true))}
            </section>

            <section className="panel">
              <h2>Popular Skills</h2>

              <div className="skills">
                {[...new Set(
                  students.flatMap(s => s.teachSkills || [])
                )].map(skill => (
                  <span className="learn" key={skill}>
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          </>
        )}

        {/* Registration */}
        {page === "Register" && (
          <section className="panel">
            <h2>Student Registration</h2>

            <form onSubmit={addStudent}>
              <label>Student Name</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Enter name"
                required
              />

              <label>Department</label>
              <input
                value={department}
                onChange={e => setDepartment(e.target.value)}
                placeholder="Example: ISE"
                required
              />

              <label>Year</label>
              <select
                value={year}
                onChange={e => setYear(e.target.value)}
                required
              >
                <option value="">Select Year</option>
                <option>1st Year</option>
                <option>2nd Year</option>
                <option>3rd Year</option>
                <option>4th Year</option>
              </select>

              <label>Skills You Can Teach</label>
              <input
                value={teach}
                onChange={e => setTeach(e.target.value)}
                placeholder="Java, Python, HTML"
                required
              />

              <label>Skills You Want to Learn</label>
              <input
                value={learn}
                onChange={e => setLearn(e.target.value)}
                placeholder="React, SQL, Java"
                required
              />

              <button type="submit">
                Register Student
              </button>
            </form>
          </section>
        )}

        {/* Find Matches */}
        {page === "Find Matches" && (
          <section className="panel">
            <h2>Find Skill Matches</h2>

            {!current && <p>Select your profile above.</p>}

            {current && matches.length === 0 && (
              <p>No matching students found.</p>
            )}

            {matches.map(s => studentCard(s, true))}
          </section>
        )}

        {/* Student Profiles */}
        {page === "Student Profiles" && (
          <section className="panel">
            <h2>Student Profiles</h2>

            <input
              placeholder="Search students or skills..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />

            {students.filter(s =>
              `${s.name} ${s.department}
              ${s.teachSkills?.join(" ")}`
                .toLowerCase()
                .includes(search.toLowerCase())
            ).map(s => studentCard(s))}
          </section>
        )}

        {/* My Profile */}
        {page === "My Profile" && (
          <section className="panel">
            <h2>My Profile</h2>

            {myProfile
              ? studentCard(myProfile)
              : <p>Select your profile above.</p>
            }
          </section>
        )}

        {/* Exchange Requests */}
        {page === "My Requests" && (
          <section className="panel">
            <h2>Exchange Requests</h2>

            {!current && <p>Select your profile above.</p>}

            {current && myRequests.length === 0 && (
              <p>No requests available.</p>
            )}

            {myRequests.map(r => (
              <div className="request" key={r._id}>
                <h3>
                  {r.sender?.name} → {r.receiver?.name}
                </h3>

                <p>
                  {r.receiver?._id === current
                    ? "Received Request"
                    : "Sent Request"}
                </p>

                <span className={
                  "status " + r.status.toLowerCase()
                }>
                  {r.status}
                </span>

                {r.receiver?._id === current &&
                  r.status === "Pending" && (
                  <div className="actions">
                    <button
                      className="accept"
                      onClick={() =>
                        updateRequest(r._id, "Accepted")
                      }
                    >
                      Accept
                    </button>

                    <button
                      className="reject"
                      onClick={() =>
                        updateRequest(r._id, "Rejected")
                      }
                    >
                      Reject
                    </button>
                  </div>
                )}

                {r.status === "Accepted" && (
                  <div className="actions">
                    <button onClick={() => openChat(r._id)}>
                      Start Chat
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        {/* My Chats */}
        {page === "My Chats" && (
          <section className="panel">
            <h2>My Chats</h2>

            {!current && <p>Select your profile above.</p>}

            {current && accepted.length === 0 && (
              <p>No accepted exchanges yet.</p>
            )}

            {accepted.map(r => (
              <div className="request" key={r._id}>
                <h3>{otherName(r)}</h3>

                <span className="status accepted">
                  Accepted
                </span>

                <p>
                  Session: {r.sessionStatus || "Not Scheduled"}
                </p>

                <button onClick={() => openChat(r._id)}>
                  Open Chat
                </button>
              </div>
            ))}
          </section>
        )}

        {/* Chat Window */}
        {page === "Chat" && activeChat && (
          <section className="panel chat-panel">

            <div className="chat-header">
              <div className="avatar">
                {otherName(activeChat)?.charAt(0)}
              </div>

              <div>
                <h2>{otherName(activeChat)}</h2>
                <span className="status accepted">
                  Exchange Accepted
                </span>
              </div>
            </div>

            {/* Study Session Status */}
            <div className="session-bar">
              <h3>Study Session</h3>

              <p>
                Status: {activeChat.sessionStatus || "Not Scheduled"}
              </p>

              {activeChat.sessionTime && (
                <p>
                  Date and Time: {
                    new Date(activeChat.sessionTime)
                      .toLocaleString()
                  }
                </p>
              )}

              <form onSubmit={scheduleSession}>
                <label>Select Study Date and Time</label>

                <input
                  type="datetime-local"
                  value={sessionTime}
                  onChange={e => setSessionTime(e.target.value)}
                  required
                />

                <button type="submit">
                  Schedule Session
                </button>
              </form>

              {activeChat.sessionStatus === "Scheduled" && (
                <button
                  className="accept"
                  onClick={completeSession}
                >
                  Mark Completed
                </button>
              )}
            </div>

            {/* Messages */}
            <div className="chat-messages">

              {messages.length === 0 && (
                <p className="empty-chat">
                  Start a conversation about your study session.
                </p>
              )}

              {messages.map(m => (
                <div
                  key={m._id}
                  className={
                    m.sender?._id === current
                      ? "message mine"
                      : "message theirs"
                  }
                >
                  <strong>
                    {m.sender?._id === current
                      ? "You"
                      : m.sender?.name}
                  </strong>

                  <p>{m.text}</p>

                  <small>
                    {new Date(m.createdAt)
                      .toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                  </small>
                </div>
              ))}

              <div ref={chatEnd}></div>
            </div>

            {/* Message Input */}
            <form
              className="chat-input"
              onSubmit={sendMessage}
            >
              <input
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Type your message..."
                maxLength={2000}
                required
              />

              <button type="submit" disabled={sending}>
                Send
              </button>
            </form>

          </section>
        )}

      </main>
    </div>
  );
}

export default App;