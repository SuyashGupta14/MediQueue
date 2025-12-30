import React from "react";
import { useParams } from "react-router-dom";

export default function ProfileDetails() {
    const { id } = useParams();

    return (
        <div className="flex flex-col items-center justify-center min-h-screen py-2">
            <h1>Profile</h1>
            <hr />
            <p className="text-4xl">
                Profile page{' '}
                <span className="p-2 rounded bg-orange-500 text-black">
                    {id}
                </span>
            </p>
        </div>
    );
}