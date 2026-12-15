import { useState } from 'react';
import { ClubPage } from '../components/Club';
import { Mail, MailOpen } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { loadMails, claimMailReward, markMailAsRead, checkAndGenerateReliefMail } from '../utils/storage';
import { SFX } from '../utils/sound';
import { formatChips } from '../utils/formatChips';
import type { Mail as MailType } from '../types/game';
import { ChipIcon } from '../components/ChipIcon';

export default function MailboxScreen() {
    const { setScreen, addChips } = useGameStore();
    const [mails, setMails] = useState<MailType[]>(() => {
        checkAndGenerateReliefMail();
        return loadMails();
    });

    const refreshMails = () => {
        checkAndGenerateReliefMail();
        setMails(loadMails());
    };



    const handleClaim = (mailId: string) => {
        if (claimMailReward(mailId)) {
            SFX.win();
            setTimeout(() => SFX.chipCollect(), 500);
            const claimedMail = mails.find(m => m.id === mailId);
            if (claimedMail && claimedMail.chipsReward) {
                addChips(claimedMail.chipsReward);
            }
            refreshMails();
        }
    };

    const handleRead = (mailId: string) => {
        markMailAsRead(mailId);
        refreshMails();
    };

    return (
        <ClubPage title="กล่องจดหมาย" back={() => { SFX.navigate(); setScreen('MENU'); }}>
            <div className="club-body inbox">
                {mails.length === 0 && <div className="empty-inbox"><MailOpen size={56} />ยังไม่มีจดหมาย</div>}
                {mails.map(mail => <article key={mail.id}>
                    <button onClick={() => !mail.isRead && handleRead(mail.id)} disabled={mail.isRead}>
                        {mail.isRead ? <MailOpen /> : <Mail />}
                        <span><b>{mail.title}</b>{mail.content}<small>{new Date(mail.createdAt).toLocaleString('th-TH')}</small></span>
                    </button>
                    {mail.chipsReward > 0 && <div>
                        <span className="balance"><ChipIcon /> {formatChips(mail.chipsReward)}</span>
                        <button className="btn-gold" disabled={mail.isClaimed} onClick={() => handleClaim(mail.id)}>
                            {mail.isClaimed ? 'รับแล้ว' : 'รับชิป'}
                        </button>
                    </div>}
                </article>)}
            </div>
        </ClubPage>
    );
}
