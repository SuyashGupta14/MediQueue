import React from "react";
import { useState } from "react";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL;

export default function Profile() {
    const navigate = useNavigate();
    const [data, setData] = useState('');

    const logout = async () => {
        try {
            await axios.get(`${API_URL}/users/logout`, {
                withCredentials: true
            });
            toast.success("Logout Successful");
            navigate('/login');
        } catch (error) {
            console.log("Logout failed", error.message);
        }
    }

    const getUserDetails = async () => {
        try {
            const response = await axios.get(`${API_URL}/users/me`, {
                withCredentials: true
            });
            console.log("User Details:", response.data);
            setData(response.data.data._id);
        } catch (error) {
            console.log("Fetching user details failed", error.message);
        }
    }

    return (
        <div className="flex flex-col items-center justify-center min-h-screen py-2">
            <h1>Profile</h1>
            <hr />
            <h1>Profile Page</h1>

            <h2 className="mt-4">
                {data === '' ? 'Nothing' : <Link to={`/profile/${data}`}>{data}</Link>}
            </h2>

            <button
                className="mt-4 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 cursor-pointer"
                onClick={logout}
            >
                Logout
            </button>

            <button
                className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-green-600 cursor-pointer"
                onClick={getUserDetails}
            >
                GetUserDetails
            </button>
        </div>
    );
}