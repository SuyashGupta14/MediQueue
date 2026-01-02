import React from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useUser } from "../contexts/UserContext";

const API_URL = import.meta.env.VITE_API_URL;

export default function Login() {
    const navigate = useNavigate();
    const { login } = useUser();
    const [user, setUser] = useState({
        email: "",
        password: "",
    });

    const [buttonDisabled, setButtonDisabled] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (user.email.length > 0 && user.password.length > 0) {
            setButtonDisabled(false);
        } else {
            setButtonDisabled(true);
        }
    }, [user]);

    const onLogin = async () => {
        try {
            setLoading(true);
            const response = await axios.post(`${API_URL}/users/login`, user, {
                withCredentials: true
            });
            console.log("Login successful", response.data);
            toast.success("Login Successful");

            // Set user in context
            login(response.data.user);

            // Navigate based on role
            const role = response.data.user.role;
            switch (role) {
                case 'ADMIN':
                    navigate('/admin/dashboard');
                    break;
                case 'RECEPTIONIST':
                    navigate('/receptionist/dashboard');
                    break;
                case 'DOCTOR':
                    navigate('/doctor/dashboard');
                    break;
                case 'PATIENT':
                default:
                    navigate('/patient/dashboard');
                    break;
            }
        }
        catch (error) {
            console.log("Login failed", error.message);
            toast.error(error.response?.data?.message || error.message);
        }
        finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-100 p-4">
            <div className="w-full max-w-md">
                <div className="bg-white rounded-2xl shadow-xl p-8">
                    {/* Logo/Home Link */}
                    <div className="text-center mb-6">
                        <Link to="/" className="inline-block">
                            <h1 className="text-3xl font-bold text-blue-600 hover:text-blue-700 transition-colors">
                                MediQ
                            </h1>
                        </Link>
                    </div>

                    <div className="text-center mb-8">
                        <h1 className="text-3xl font-bold text-gray-900 mb-2">
                            Welcome Back
                        </h1>
                        <p className="text-gray-600">
                            {loading ? "Processing..." : "Log in to your account"}
                        </p>
                    </div>

                    <div className="space-y-6">
                        <div>
                            <label
                                htmlFor="email"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                Email
                            </label>

                            <input
                                id="email"
                                type="email"
                                value={user.email}
                                onChange={(e) => setUser({ ...user, email: e.target.value })}
                                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all outline-none text-black placeholder-gray-400"
                                placeholder="Enter your email"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="password"
                                className="block text-sm font-medium text-gray-700 mb-2"
                            >
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                value={user.password}
                                onChange={(e) => setUser({ ...user, password: e.target.value })}
                                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all outline-none text-black placeholder-gray-400"
                                placeholder="Enter your password"
                            />
                        </div>

                        <div className="flex items-center justify-end">
                            <a href="#" className="text-sm text-purple-600 hover:text-purple-700 font-medium">
                                Forgot password?
                            </a>
                        </div>

                        <button
                            onClick={onLogin}
                            className="w-full bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 transition-colors shadow-lg hover:shadow-xl"
                        >
                            {buttonDisabled ? "Fill all fields" : loading ? "Logging in..." : "Log In"}
                        </button>
                    </div>

                    <div className="mt-6 text-center">
                        <p className="text-gray-600 text-sm">
                            Don't have an account?{' '}
                            <Link to="/signup" className="text-purple-600 font-medium hover:underline">Visit Signup Page</Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}