import React from "react";
import { Link } from "react-router-dom";

export default function Home() {
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
            {/* Navigation Bar */}
            <nav className="bg-white shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        {/* Logo */}
                        <div className="flex items-center">
                            <h1 className="text-2xl font-bold text-blue-600">MediQ</h1>
                        </div>

                        {/* Navigation Links */}
                        <div className="hidden md:flex items-center space-x-8">
                            <a href="#home" className="text-gray-700 hover:text-blue-600 font-medium">
                                Home
                            </a>
                            <a href="#clinics" className="text-gray-700 hover:text-blue-600 font-medium">
                                Clinics
                            </a>
                            <a href="#about" className="text-gray-700 hover:text-blue-600 font-medium">
                                About
                            </a>
                            <a href="#features" className="text-gray-700 hover:text-blue-600 font-medium">
                                Features
                            </a>
                            <a href="#contact" className="text-gray-700 hover:text-blue-600 font-medium">
                                Contact
                            </a>
                        </div>

                        {/* Auth Buttons */}
                        <div className="flex items-center space-x-4">
                            <Link
                                to="/login"
                                className="text-gray-700 hover:text-blue-600 font-medium"
                            >
                                Login
                            </Link>
                            <Link
                                to="/signup"
                                className="bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                            >
                                Sign Up
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Hero Section */}
            <section id="home" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
                <div className="text-center">
                    <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
                        Smart Health.<span className="text-blue-600">Zero Time Waste.</span>
                    </h1>
                    <p className="text-xl text-gray-600 max-w-4xl mx-auto mb-10">
                        Revolutionizing healthcare with intelligent queue management. Reduce waiting times and eliminate
                        hassle in the healthcare system.
                    </p>
                    <div className="flex justify-center space-x-4">
                        <Link
                            to="/signup"
                            className="bg-blue-600 text-white px-8 py-4 rounded-lg font-semibold text-lg hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl"
                        >
                            Explore Solutions
                        </Link>
                        <a
                            href="#about"
                            className="bg-white text-blue-600 px-8 py-4 rounded-lg font-semibold text-lg border-2 border-blue-600 hover:bg-blue-50 transition-colors"
                        >
                            View Overview
                        </a>
                    </div>
                </div>

                {/* Scroll Down Arrow */}
                <div className="flex justify-center mt-16">
                    <svg
                        className="w-8 h-8 text-gray-400 animate-bounce"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 14l-7 7m0 0l-7-7m7 7V3"
                        />
                    </svg>
                </div>
            </section>

            {/* Solutions Section */}
            <section id="clinics" className="bg-white py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Our Vision, Health First
                        </h2>
                        <p className="text-xl text-gray-600">
                            Our platform addresses the challenge of long queues in modern healthcare
                        </p>
                    </div>

                    <div className="grid md:grid-cols-1 gap-8 max-w-4xl mx-auto">
                        {/* Queue Management Card */}
                        <div className="bg-blue-50 rounded-2xl p-8 border-2 border-blue-100">
                            <div className="flex items-center mb-6">
                                <div className="bg-blue-200 p-4 rounded-xl">
                                    <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <h3 className="text-2xl font-bold text-gray-900 ml-4">
                                    Smart OPD Queue Management
                                </h3>
                            </div>
                            <p className="text-gray-700 mb-6">
                                Eliminate patient waiting anxiety with real-time queue tracking,
                                accurate ETAs, and smart notifications. Transform the hospitals/clinics
                                visit experience.
                            </p>
                            <div className="space-y-3">
                                <div className="flex items-center">
                                    <svg className="w-6 h-6 text-blue-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                    <span className="text-gray-700">Digital check-in & live tracking</span>
                                </div>
                                <div className="flex items-center">
                                    <svg className="w-6 h-6 text-blue-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <span className="text-gray-700">Accurate wait time estimates</span>
                                </div>
                                <div className="flex items-center">
                                    <svg className="w-6 h-6 text-blue-600 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                    </svg>
                                    <span className="text-gray-700">Doctor availability schedules in near future</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Vision Section */}
            <section id="about" className="py-20 bg-gradient-to-br from-slate-50 to-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Transforming Healthcare Through Innovation
                        </h2>
                        <p className="text-xl text-gray-600 max-w-4xl mx-auto">
                            We believe healthcare should be efficient, sustainable, and patient-centered. Our platform eliminates long queues by streamlining access to care.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {/* Vision */}
                        <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
                            <div className="bg-blue-100 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-3">Our Vision</h3>
                            <p className="text-gray-600">
                                Creating a world where healthcare is seamlessly efficient, with zero waiting
                                anxiety, powered by intelligent technology.
                            </p>
                        </div>

                        {/* Target Users */}
                        <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
                            <div className="bg-green-100 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-3">Target Users</h3>
                            <p className="text-gray-600">
                                Hospitals, clinics, patients, healthcare administrators, and resource utilization.
                            </p>
                        </div>

                        {/* Impact */}
                        <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
                            <div className="bg-purple-100 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-gray-900 mb-3">Impact</h3>
                            <p className="text-gray-600">
                                Reducing patient stress, improving healthcare efficiency, minimizing medical
                                waste, and creating sustainable healthcare ecosystems for better outcomes.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Problems Section */}
            <section className="py-20 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            The Problems We Solve
                        </h2>
                    </div>

                    <div className="grid md:grid-cols-1 gap-8 max-w-4xl mx-auto">
                        {/* Queue Management Crisis */}
                        <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-8 rounded-2xl border-2 border-blue-200">
                            <h3 className="text-2xl font-bold text-blue-900 mb-4">
                                Queue Management Crisis
                            </h3>
                            <p className="text-gray-700">
                                Patients spend hours in uncertainty, not knowing when they'll be seen. This
                                creates stress, overcrowding, and inefficient resource allocation in
                                healthcare facilities.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section id="features" className="py-20 bg-gradient-to-br from-slate-50 to-slate-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Powerful Features for Modern Healthcare
                        </h2>
                        <p className="text-xl text-gray-600">
                            Explore the comprehensive features that make our platform the complete solution for
                            healthcare efficiency and waste reduction
                        </p>
                    </div>

                    {/* Tab Buttons */}
                    <div className="flex justify-center mb-12">
                        <div className="bg-white rounded-lg p-2 shadow-lg">
                            <button className="px-8 py-3 bg-blue-600 text-white rounded-lg font-semibold">
                                Queue Management
                            </button>
                        </div>
                    </div>

                    {/* Features Grid */}
                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
                        {/* Digital Queue Check-in */}
                        <div className="bg-white p-6 rounded-xl shadow-lg">
                            <div className="bg-blue-100 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">
                                Digital Queue Check-in
                            </h3>
                            <p className="text-gray-600 text-sm">
                                Simple registration with name, department, and automatic token generation
                            </p>
                        </div>

                        {/* Live Queue Tracking */}
                        <div className="bg-white p-6 rounded-xl shadow-lg">
                            <div className="bg-blue-100 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">
                                Live Queue Tracking
                            </h3>
                            <p className="text-gray-600 text-sm">
                                Real-time visibility of queue position and how many patients are ahead
                            </p>
                        </div>

                        {/* Smart Notifications */}
                        <div className="bg-white p-6 rounded-xl shadow-lg">
                            <div className="bg-blue-100 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">
                                Smart Notifications
                            </h3>
                            <p className="text-gray-600 text-sm">
                                Email, SMS, and WhatsApp alerts for queue updates and appointment reminders
                            </p>
                        </div>

                        {/* Admin Analytics */}
                        <div className="bg-white p-6 rounded-xl shadow-lg">
                            <div className="bg-blue-100 w-14 h-14 rounded-xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">
                                Admin Analytics
                            </h3>
                            <p className="text-gray-600 text-sm">
                                Comprehensive dashboard with wait time analytics and peak hour insights
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Contact Section */}
            <section id="contact" className="py-20 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold text-gray-900 mb-4">
                            Ready to Transform Your Healthcare Facility?
                        </h2>
                        <p className="text-xl text-gray-600">
                            Get in touch with our team to learn how our platform can optimize your operations
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 gap-12">
                        {/* Contact Info */}
                        <div>
                            <h3 className="text-2xl font-bold text-gray-900 mb-6">Contact Information</h3>

                            <div className="space-y-4">
                                <div className="flex items-center">
                                    <div className="bg-blue-100 p-3 rounded-lg">
                                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-semibold text-gray-900">Email</p>
                                        <p className="text-gray-600">mediQavn23@gmail.com</p>
                                    </div>
                                </div>

                                <div className="flex items-center">
                                    <div className="bg-blue-100 p-3 rounded-lg">
                                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-semibold text-gray-900">Phone</p>
                                        <p className="text-gray-600">+91 9826728392</p>
                                    </div>
                                </div>

                                <div className="flex items-center">
                                    <div className="bg-blue-100 p-3 rounded-lg">
                                        <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                    </div>
                                    <div className="ml-4">
                                        <p className="text-sm font-semibold text-gray-900">WhatsApp</p>
                                        <p className="text-gray-600">+91 9826728392</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Contact Form */}
                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-8 rounded-2xl">
                            <form className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Your Name
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        placeholder="Enter your name"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Enter Your Email
                                    </label>
                                    <input
                                        type="email"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        placeholder="Enter your email"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Enter Your Organization Name
                                    </label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        placeholder="Enter organization name"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Enter Message
                                    </label>
                                    <textarea
                                        rows="4"
                                        className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                        placeholder="Your message"
                                    ></textarea>
                                </div>

                                <button
                                    type="submit"
                                    className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center"
                                >
                                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                    </svg>
                                    Send Message
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-gray-900 text-white py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid md:grid-cols-3 gap-8">
                        {/* Company Info */}
                        <div>
                            <h3 className="text-2xl font-bold mb-4">MediQ</h3>
                            <p className="text-gray-400 mb-4">
                                Revolutionizing healthcare with intelligent queue management. Smart Health.
                            </p>
                            <p className="text-gray-400">
                                Made with <span className="text-red-500">❤</span> for better healthcare
                            </p>
                        </div>

                        {/* Solutions */}
                        <div>
                            <h4 className="text-lg font-semibold mb-4">Solutions</h4>
                            <ul className="space-y-2">
                                <li>
                                    <a href="#clinics" className="text-gray-400 hover:text-white">
                                        Queue Management
                                    </a>
                                </li>
                                <li>
                                    <a href="#features" className="text-gray-400 hover:text-white">
                                        Analytics Dashboard
                                    </a>
                                </li>
                            </ul>
                        </div>

                        {/* Company */}
                        <div>
                            <h4 className="text-lg font-semibold mb-4">Company</h4>
                            <ul className="space-y-2">
                                <li>
                                    <a href="#about" className="text-gray-400 hover:text-white">
                                        About Us
                                    </a>
                                </li>
                                <li>
                                    <a href="#contact" className="text-gray-400 hover:text-white">
                                        Contact
                                    </a>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}