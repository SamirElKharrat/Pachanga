import React from 'react';
import LeagueHome from '../atoms/LeagueHome';
import { useParams } from 'react-router-dom';
import LeagueInfo from '../atoms/LeagueInfo';

/**
 * League wrapper component that determines whether to show the league listing or specific league info.
 * 
 * @returns {React.ReactElement} The League listing or details view.
 */
const League = () => {
    let { id } = useParams();

    return (
        <div className="mx-auto w-full max-w-[1280px] px-3 pb-12 pt-4 sm:px-5">
            {id ? <LeagueInfo leagueId={id} /> : <LeagueHome />}
        </div>
    );
};

export default League;
