import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import styled from 'styled-components';
import {
  Button,
  Field,
  Group,
  Hint,
  errorText,
  theme,
} from '../../../components/dashboard/ui';

const API = `${import.meta.env.VITE_API_URL}/api/v1/admin`;
const options = { withCredentials: true };

const List = styled.ul`
  list-style: none;

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
  }
  li + li {
    border-top: 1px solid ${theme.line};
  }
`;

const Avatar = styled.div`
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: ${theme.raised};
  font-weight: 600;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const Who = styled.div`
  flex: 1;
  min-width: 0;

  strong {
    font-size: 15px;
    font-weight: 500;
  }
  p {
    margin-top: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const Person = ({ user, note, children }) => {
  const name = user.displayName || user.username;
  return (
    <li>
      <Avatar aria-hidden='true'>
        {user.displayImage ? (
          <img src={user.displayImage} alt='' />
        ) : (
          name.charAt(0).toUpperCase()
        )}
      </Avatar>
      <Who>
        <strong>
          {name}
          {note}
        </strong>
        <Hint>{user.email}</Hint>
      </Who>
      {children}
    </li>
  );
};

const AdminSettings = ({ notify }) => {
  const { currentUser } = useSelector((state) => state.user);
  const [admins, setAdmins] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);

  const loadAdmins = () =>
    axios
      .get(`${API}/admins`, options)
      .then(({ data }) => setAdmins(data.admins))
      .catch((err) => notify(errorText(err, 'The admin list did not load.'), true));

  useEffect(() => {
    loadAdmins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const search = query.trim();
    if (!search) {
      setResults(null);
      return undefined;
    }
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.get(`${API}/users/search`, {
          ...options,
          params: { q: search },
        });
        if (current) setResults(data.users.filter(({ role }) => role !== 'admin'));
      } catch {
        if (current) setResults([]);
      }
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  const change = async (user, action, done) => {
    try {
      await axios.put(`${API}/users/${user._id}/${action}`, {}, options);
      notify(done);
      setQuery('');
      loadAdmins();
    } catch (err) {
      notify(errorText(err, 'That did not work. Try again.'), true);
    }
  };

  const promote = (user) => {
    const name = user.displayName || user.username;
    if (
      window.confirm(
        `Make ${name} an admin? They will be able to change everything in this dashboard.`
      )
    )
      change(user, 'promote', `${name} is now an admin`);
  };

  const demote = (user) => {
    const name = user.displayName || user.username;
    if (window.confirm(`Remove ${name} as an admin? They keep their normal account.`))
      change(user, 'demote', `${name} is no longer an admin`);
  };

  return (
    <>
      <Group title='People with admin access'>
        <List>
          {admins.map((admin) => {
            const isMe = admin._id === currentUser._id;
            return (
              <Person key={admin._id} user={admin} note={isMe && ' (you)'}>
                {!isMe && (
                  <Button
                    type='button'
                    $variant='danger'
                    onClick={() => demote(admin)}
                  >
                    Remove
                  </Button>
                )}
              </Person>
            );
          })}
        </List>
      </Group>
      <Group title='Add an admin'>
        <Field
          type='search'
          label='Find a user'
          placeholder='Name or email'
          value={query}
          onChange={setQuery}
        />
        {results?.length === 0 && <Hint>No matching users.</Hint>}
        {results?.length > 0 && (
          <List>
            {results.map((user) => (
              <Person key={user._id} user={user}>
                <Button type='button' onClick={() => promote(user)}>
                  Make admin
                </Button>
              </Person>
            ))}
          </List>
        )}
      </Group>
    </>
  );
};

export default AdminSettings;
