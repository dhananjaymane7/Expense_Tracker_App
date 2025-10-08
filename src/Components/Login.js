import React from 'react';

export default function Login() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = (e) => {
    e.preventDefault(); 
    console.log("Username:", username);
    console.log("Password:", password);
    setSubmitted(true);

  };

  return (
    <div>
      <div className="login-container">   
        <h2>Login</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username:</label>
            <input
              type="text"
              id="username"
              name="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password:</label>
            <input
              type="password"
              id="password"
              name="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit">Login</button>
         
        </form>
        {submitted && (
            <div className='success-message'>
                <h3>Login Successful!</h3>
                <p>Welcome, {username}!</p>
                <p>with, {password}</p>
            </div>
        )}
      </div>  
    </div>
  );
}
